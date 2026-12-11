import {
  BatchSubResponseSchema,
  maxBatchSize,
} from "@server/lib/batch/batch.dto";
import type { BatchSubResponse } from "@server/lib/batch/batch.dto";

const nullBodyStatuses = new Set([101, 204, 205, 304]);

const unbatchableHeaderNames = new Set([
  "authorization",
  "cookie",
  "x-api-key",
]);

interface PendingRequest {
  input: RequestInfo | URL;
  init: RequestInit | undefined;
  path: string;
  signal: AbortSignal | undefined;
  settled: boolean;
  resolve: (response: Response) => void;
  reject: (error: Error) => void;
  cleanup?: () => void;
}

const queue: PendingRequest[] = [];
let flushTimer: ReturnType<typeof setTimeout> | undefined;

function abortError(signal: AbortSignal) {
  return signal.reason instanceof Error
    ? signal.reason
    : new DOMException("The operation was aborted.", "AbortError");
}

function hasUnbatchableHeaders(headers: HeadersInit | undefined) {
  if (!headers) {
    return false;
  }

  for (const [name] of new Headers(headers)) {
    if (unbatchableHeaderNames.has(name.toLowerCase())) {
      return true;
    }
  }

  return false;
}

function batchablePath(input: RequestInfo | URL, init?: RequestInit) {
  if (input instanceof Request) {
    return;
  }

  const method = (init?.method ?? "GET").toUpperCase();

  if (
    method !== "GET" ||
    (init?.body !== undefined && init.body !== null) ||
    init?.signal?.aborted
  ) {
    return;
  }

  if (hasUnbatchableHeaders(init?.headers)) {
    return;
  }

  const url = new URL(
    input instanceof URL ? input.href : input,
    window.location.origin
  );

  if (
    url.origin !== window.location.origin ||
    !url.pathname.startsWith("/api/") ||
    url.pathname === "/api/batch" ||
    url.pathname.startsWith("/api/batch/") ||
    url.pathname === "/api/auth/get-session"
  ) {
    return;
  }

  return `${url.pathname}${url.search}`;
}

function toResponse(item: BatchSubResponse) {
  const body =
    item.body === null || nullBodyStatuses.has(item.status) ? null : item.body;

  return new Response(body, { status: item.status, headers: item.headers });
}

function clearFlushTimer() {
  if (flushTimer !== undefined) {
    clearTimeout(flushTimer);
    flushTimer = undefined;
  }
}

function scheduleFlush() {
  if (queue.length >= maxBatchSize) {
    clearFlushTimer();
    void flush();

    return;
  }

  flushTimer ??= setTimeout(() => {
    flushTimer = undefined;
    void flush();
  }, 0);
}

async function readNdjsonStream(
  response: Response,
  onItem: (item: BatchSubResponse) => void
) {
  const reader = response
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();

  let buffer = "";

  const emitLine = (line: string) => {
    if (line) {
      onItem(BatchSubResponseSchema.parse(JSON.parse(line)));
    }
  };

  for (;;) {
    const chunk = await reader.read();

    if (chunk.done) {
      break;
    }

    buffer += chunk.value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      emitLine(line);
    }
  }

  emitLine(buffer);
}

async function sendSingle(entry: PendingRequest) {
  entry.cleanup?.();
  entry.settled = true;

  try {
    entry.resolve(await fetch(entry.input, entry.init));
  } catch (error) {
    entry.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

async function flush() {
  const batch = queue.splice(0, maxBatchSize);

  if (queue.length > 0) {
    scheduleFlush();
  }

  if (batch.length === 0) {
    return;
  }

  if (batch.length === 1 && batch[0]) {
    await sendSingle(batch[0]);

    return;
  }

  const controller = new AbortController();
  let remaining = batch.length;

  function settleResolve(entry: PendingRequest, response: Response) {
    if (entry.settled) {
      return;
    }

    entry.settled = true;
    entry.cleanup?.();
    remaining -= 1;
    entry.resolve(response);
  }

  function settleReject(entry: PendingRequest, error: Error) {
    if (entry.settled) {
      return;
    }

    entry.settled = true;
    entry.cleanup?.();
    remaining -= 1;
    entry.reject(error);

    if (remaining === 0) {
      controller.abort();
    }
  }

  for (const entry of batch) {
    entry.cleanup?.();
    entry.cleanup = undefined;

    if (entry.signal) {
      const { signal } = entry;
      const onAbort = () => settleReject(entry, abortError(signal));

      if (signal.aborted) {
        settleReject(entry, abortError(signal));
      } else {
        signal.addEventListener("abort", onAbort, { once: true });
        entry.cleanup = () => signal.removeEventListener("abort", onAbort);
      }
    }
  }

  if (remaining === 0) {
    return;
  }

  try {
    const response = await fetch("/api/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        requests: batch.map(({ path }) => ({ path })),
      }),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      throw new Error(`Batch request failed with status ${response.status}`);
    }

    await readNdjsonStream(response, (item) => {
      const entry = batch[item.index];

      if (entry) {
        settleResolve(entry, toResponse(item));
      }
    });

    for (const entry of batch) {
      settleReject(entry, new Error("Incomplete batch response"));
    }
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));

    for (const entry of batch) {
      settleReject(entry, failure);
    }
  }
}

export async function batchedFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const path = batchablePath(input, init);

  if (!path) {
    return await fetch(input, init);
  }

  const { promise, resolve, reject } = Promise.withResolvers<Response>();
  const signal = init?.signal ?? undefined;

  const entry: PendingRequest = {
    input,
    init,
    path,
    signal,
    settled: false,
    resolve,
    reject,
  };

  if (signal) {
    const onAbort = () => {
      const index = queue.indexOf(entry);

      if (index !== -1) {
        queue.splice(index, 1);

        if (queue.length === 0) {
          clearFlushTimer();
        }

        entry.settled = true;
        reject(abortError(signal));
      }
    };

    signal.addEventListener("abort", onAbort, { once: true });
    entry.cleanup = () => signal.removeEventListener("abort", onAbort);
  }

  queue.push(entry);
  scheduleFlush();

  return await promise;
}
