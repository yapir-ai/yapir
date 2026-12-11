import type { HonoEnv } from "@server/lib/hono/hono.factory";
import { hono } from "@server/lib/hono/hono.factory";
import { validator } from "hono-openapi";

import { BatchRequest } from "./batch.dto";
import type { BatchSubResponse } from "./batch.dto";

export interface BatchDispatcher {
  fetch?: (
    request: Request,
    env: HonoEnv["Bindings"]
  ) => Promise<Response> | Response;
}

const excludedResponseHeaders = new Set([
  "set-cookie",
  "content-length",
  "content-encoding",
  "transfer-encoding",
]);

const nullBodyStatuses = new Set([101, 204, 205, 304]);

const encoder = new TextEncoder();

export const batchRoutes = (dispatcher: BatchDispatcher) =>
  hono().post("/", validator("json", BatchRequest), (c) => {
    const { requests } = c.req.valid("json");
    const { origin } = new URL(c.req.url);
    const baseHeaders = new Headers(c.req.raw.headers);
    baseHeaders.delete("content-type");
    baseHeaders.delete("content-length");

    const env: HonoEnv["Bindings"] = {
      executionContext: c.env.executionContext,
      container: c.var.container,
    };

    let closed = false;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          await Promise.all(
            requests.map(async ({ path }, index) => {
              const startedAt = performance.now();
              const subUrl = new URL(path, origin);

              const subRequest = new Request(subUrl.href, {
                method: "GET",
                headers: new Headers(baseHeaders),
              });

              const response = await dispatcher.fetch!(subRequest, env);

              const body = nullBodyStatuses.has(response.status)
                ? null
                : await response.text();

              const headers = [...response.headers.entries()].filter(
                ([name]) => !excludedResponseHeaders.has(name.toLowerCase())
              );

              console.log(
                JSON.stringify({
                  type: "batch_subrequest",
                  path: subUrl.pathname,
                  status: response.status,
                  durationMs: Math.round(performance.now() - startedAt),
                })
              );

              if (!closed) {
                const payload: BatchSubResponse = {
                  index,
                  status: response.status,
                  headers,
                  body,
                };

                controller.enqueue(
                  encoder.encode(`${JSON.stringify(payload)}\n`)
                );
              }
            })
          );
        } finally {
          if (!closed) {
            closed = true;
            controller.close();
          }
        }
      },
      cancel() {
        closed = true;
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
      },
    });
  });
