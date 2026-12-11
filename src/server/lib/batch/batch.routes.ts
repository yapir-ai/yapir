import { hono } from "@server/lib/hono/hono.factory";
import { validator } from "hono-openapi";

import { BatchRequest } from "./batch.dto";
import type { BatchSubResponse } from "./batch.dto";

const encoder = new TextEncoder();

export const batchRoutes = hono().post(
  "/",
  validator("json", BatchRequest),
  (c) => {
    const { requests } = c.req.valid("json");
    const env = { ...c.env, container: c.var.container };
    const headers = new Headers(c.req.raw.headers);
    headers.delete("content-type");
    headers.delete("content-length");

    async function subResponse(
      path: string,
      index: number
    ): Promise<BatchSubResponse> {
      const startedAt = performance.now();
      const url = new URL(path, c.req.url);

      const response = await c.env.dispatch(
        new Request(url.href, { headers }),
        env
      );

      const body = await response.text();

      console.log(
        JSON.stringify({
          type: "batch_subrequest",
          path: url.pathname,
          status: response.status,
          durationMs: Math.round(performance.now() - startedAt),
        })
      );

      return {
        index,
        status: response.status,
        headers: [...response.headers].filter(
          ([name]) => name === "content-type"
        ),
        body: body || null,
      };
    }

    const lines = new ReadableStream<Uint8Array>({
      async start(controller) {
        await Promise.all(
          requests.map(async ({ path }, index) => {
            const line = JSON.stringify(await subResponse(path, index));
            controller.enqueue(encoder.encode(`${line}\n`));
          })
        );
        controller.close();
      },
    });

    return new Response(lines, {
      headers: { "Content-Type": "application/x-ndjson" },
    });
  }
);
