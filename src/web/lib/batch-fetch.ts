import { maxBatchSize } from "@server/lib/batch/batch.dto";
import type { BatchSubResponse } from "@server/lib/batch/batch.dto";

interface PendingRequest extends PromiseWithResolvers<Response> {
  path: string;
  signal: AbortSignal;
}

interface FollowUpSpec {
  path: string;
  after: { index: number; field: string; param: string };
}

declare global {
  interface Window {
    __batchBootstrap?: Map<string, Promise<BatchSubResponse>>;
  }
}

const sessionPath = "/api/auth/get-session";

const queue: PendingRequest[] = [];

function bootstrapMap() {
  window.__batchBootstrap ??= new Map();

  return window.__batchBootstrap;
}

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
    scheduleFlush();
  }

  return await pending.promise;
}

function scheduleFlush() {
  let hops = 4;

  function step() {
    hops -= 1;

    if (hops === 0) {
      flush();
    } else {
      queueMicrotask(step);
    }
  }

  queueMicrotask(step);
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

function planFollowUps(batch: PendingRequest[]): FollowUpSpec[] {
  const followUps: FollowUpSpec[] = [];

  for (const [index, { path }] of batch.entries()) {
    if (
      batch.length + followUps.length < maxBatchSize &&
      path.startsWith("/api/tasks?") &&
      path.includes("state=blocked")
    ) {
      followUps.push({
        path: "/api/executions?sort=id&order=desc&offset=0&latest=true",
        after: { index, field: "id", param: "taskId" },
      });
    }
  }

  return followUps;
}

function registerFollowUpPath(
  spec: FollowUpSpec,
  parentBody: string,
  promise: Promise<BatchSubResponse>
) {
  // SAFETY: successful list endpoints return an object with an items array of id-bearing records.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const { items } = JSON.parse(parentBody) as {
    items?: { id?: string }[];
  };

  const values = [
    ...new Set(
      (items ?? [])
        .map((item) => item.id)
        .filter((value): value is string => Boolean(value))
    ),
  ];

  if (values.length === 0) {
    return false;
  }

  const url = new URL(spec.path, location.origin);

  for (const value of values) {
    url.searchParams.append(spec.after.param, value);
  }

  url.searchParams.set("limit", String(values.length));
  bootstrapMap().set(canonicalPath(url.pathname + url.search), promise);

  return true;
}

async function deliver(batch: PendingRequest[]) {
  const followUps = planFollowUps(batch);

  const followUpEntries = followUps.map((spec) => {
    const deferred = Promise.withResolvers<BatchSubResponse>();
    deferred.promise.catch(() => null);

    return { spec, registered: false, ...deferred };
  });

  const response = await fetch("/api/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: [...batch.map(({ path }) => ({ path })), ...followUps],
    }),
  });

  if (!response.ok) {
    const error = new Error(
      `Batch request failed with status ${response.status}`
    );

    for (const entry of followUpEntries) {
      entry.reject(error);
    }

    throw error;
  }

  const lines = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  const expected = batch.length + followUpEntries.length;

  let rest = "";
  let answered = 0;

  for (;;) {
    const { done, value } = await lines.read();

    if (done) {
      if (answered < expected) {
        const error = new Error("The batch ended before every response");

        for (const entry of followUpEntries) {
          entry.reject(error);
        }

        throw error;
      }

      return;
    }

    const complete = (rest + value).split("\n");
    rest = complete.pop()!;

    for (const line of complete) {
      // SAFETY: /api/batch streams JSON lines conforming to BatchSubResponse.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      const sub = JSON.parse(line) as BatchSubResponse;
      answered += 1;

      if (sub.index >= batch.length) {
        const entry = followUpEntries[sub.index - batch.length]!;

        if (sub.path && !entry.registered) {
          entry.registered = true;
          bootstrapMap().set(canonicalPath(sub.path), entry.promise);
        }

        entry.resolve(sub);
        continue;
      }

      if (sub.status === 200 && sub.body) {
        for (const entry of followUpEntries) {
          if (entry.spec.after.index === sub.index && !entry.registered) {
            entry.registered = registerFollowUpPath(
              entry.spec,
              sub.body,
              entry.promise
            );
          }
        }
      }

      const { signal, resolve, reject } = batch[sub.index]!;

      if (signal.aborted) {
        reject(signal.reason);
      } else {
        resolve(
          new Response(sub.body, { status: sub.status, headers: sub.headers })
        );
      }
    }
  }
}
