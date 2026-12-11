import { maxBatchSize } from "@server/lib/batch/batch.dto";
import type { BatchSubResponse } from "@server/lib/batch/batch.dto";

interface PendingRequest extends PromiseWithResolvers<Response> {
  path: string;
  signal: AbortSignal;
}

declare global {
  interface Window {
    __batchBootstrap?: Map<string, Promise<BatchSubResponse>>;
  }
}

const sessionPath = "/api/auth/get-session";

const queue: PendingRequest[] = [];

function canonicalPath(path: string) {
  const index = path.indexOf("?");

  if (index === -1) {
    return path;
  }

  const params = [...new URLSearchParams(path.slice(index + 1))].toSorted(
    (left, right) =>
      left[0] === right[0]
        ? left[1].localeCompare(right[1])
        : left[0].localeCompare(right[0])
  );

  return `${path.slice(0, index)}?${new URLSearchParams(params)}`;
}

function takeBootstrap(path: string): Promise<BatchSubResponse> | undefined {
  const map = window.__batchBootstrap;
  const key = canonicalPath(path);
  const entry = map?.get(key);

  if (entry) {
    map?.delete(key);
  }

  return entry;
}

export async function batchedFetch(
  input: RequestInfo | URL,
  init?: RequestInit
) {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const path = url.pathname + url.search;

  if (request.method === "GET" && url.origin === location.origin) {
    const preloaded = takeBootstrap(path);

    if (preloaded) {
      try {
        const { status, headers, body } = await preloaded;

        if (request.signal.aborted) {
          throw request.signal.reason;
        }

        return new Response(body, { status, headers });
      } catch {
        if (request.signal.aborted) {
          throw request.signal.reason;
        }
      }
    }
  }

  if (
    request.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname === sessionPath
  ) {
    return await fetch(input, init);
  }

  const pending = {
    path,
    signal: request.signal,
    ...Promise.withResolvers<Response>(),
  };

  if (queue.push(pending) === 1) {
    setTimeout(flush, 0);
  }

  return await pending.promise;
}

function flush() {
  while (queue.length > 0) {
    void send(queue.splice(0, maxBatchSize));
  }
}

async function send(batch: PendingRequest[]) {
  try {
    await deliver(batch);
  } catch (error) {
    for (const { reject } of batch) {
      reject(error);
    }
  }
}

async function deliver(batch: PendingRequest[]) {
  const response = await fetch("/api/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requests: batch.map(({ path }) => ({ path })) }),
  });

  if (!response.ok) {
    throw new Error(`Batch request failed with status ${response.status}`);
  }

  const lines = response.body!.pipeThrough(new TextDecoderStream()).getReader();

  let rest = "";
  let answered = 0;

  for (;;) {
    const { done, value } = await lines.read();

    if (done) {
      if (answered < batch.length) {
        throw new Error("The batch ended before every response");
      }

      return;
    }

    const complete = (rest + value).split("\n");
    rest = complete.pop()!;

    for (const line of complete) {
      // SAFETY: /api/batch streams JSON lines conforming to BatchSubResponse.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      const { index, status, headers, body } = JSON.parse(
        line
      ) as BatchSubResponse;

      const { signal, resolve, reject } = batch[index]!;
      answered += 1;

      if (signal.aborted) {
        reject(signal.reason);
      } else {
        resolve(new Response(body, { status, headers }));
      }
    }
  }
}
