import { hono } from "@server/lib/hono/hono.factory";
import { validator } from "hono-openapi";

import { BatchRequest } from "./batch.dto";
import type { BatchSubResponse } from "./batch.dto";

const encoder = new TextEncoder();

export const batchRoutes = hono().post(
  "/",
  validator("json", BatchRequest),
  async (c) => {
    const { requests } = c.req.valid("json");
    const env = { ...c.env, container: c.var.container };
    const headers = new Headers(c.req.raw.headers);
    headers.delete("content-type");
    headers.delete("content-length");

    async function runSubRequest(path: string, index: number) {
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
        setCookies:
          url.pathname === "/api/auth/get-session"
            ? response.headers.getSetCookie()
            : [],
        payload: {
          index,
          status: response.status,
          headers: [...response.headers].filter(
            ([name]) => name === "content-type"
          ),
          body: body || null,
        } satisfies BatchSubResponse,
      };
    }

    const pending = requests.map(({ path }, index) => ({
      path,
      promise: runSubRequest(path, index),
    }));

    const responseHeaders = new Headers({
      "Content-Type": "application/x-ndjson",
    });

    const sessionEntry = pending.find(
      ({ path }) =>
        new URL(path, c.req.url).pathname === "/api/auth/get-session"
    );

    if (sessionEntry) {
      const { setCookies } = await sessionEntry.promise;

      for (const cookie of setCookies) {
        responseHeaders.append("set-cookie", cookie);
      }
    }

    const lines = new ReadableStream<Uint8Array>({
      async start(controller) {
        await Promise.all(
          pending.map(async ({ promise }) => {
            const { payload } = await promise;
            controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
          })
        );
        controller.close();
      },
    });

    return new Response(lines, { headers: responseHeaders });
  }
);
