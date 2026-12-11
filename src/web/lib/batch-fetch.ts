import {
  BatchSubResponseSchema,
  maxBatchSize,
} from "@server/lib/batch/batch.dto";

interface PendingRequest extends PromiseWithResolvers<Response> {
  path: string;
}

const sessionPath = "/api/auth/get-session";

const queue: PendingRequest[] = [];

export async function batchedFetch(
  input: RequestInfo | URL,
  init?: RequestInit
) {
  const request = new Request(input, init);
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname === sessionPath
  ) {
    return await fetch(input, init);
  }

  const pending = {
    path: url.pathname + url.search,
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

  for (;;) {
    const { done, value } = await lines.read();

    if (done) {
      return;
    }

    const complete = (rest + value).split("\n");
    rest = complete.pop()!;

    for (const line of complete) {
      const { index, status, headers, body } = BatchSubResponseSchema.parse(
        JSON.parse(line)
      );

      batch[index]!.resolve(new Response(body, { status, headers }));
    }
  }
}
