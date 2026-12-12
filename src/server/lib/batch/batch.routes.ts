import { hono } from "@server/lib/hono/hono.factory";
import { validator } from "hono-openapi";
import { z } from "zod";

import { BatchRequest } from "./batch.dto";
import type { BatchSubResponse } from "./batch.dto";

const encoder = new TextEncoder();

interface SubResult {
  setCookies: string[];
  payload: BatchSubResponse;
}

function extractFollowUpValues(body: string | null, field: string) {
  if (!body) {
    return [];
  }

  const parsed = z
    .object({
      items: z.array(z.object({ [field]: z.string().nullable().optional() })),
    })
    .safeParse(JSON.parse(body));

  if (!parsed.success) {
    return [];
  }

  const values = new Set<string>();

  for (const item of parsed.data.items) {
    const value = item[field];

    if (value) {
      values.add(value);
    }
  }

  return [...values];
}

function buildFollowUpPath(basePath: string, param: string, values: string[]) {
  const url = new URL(basePath, "http://batch.local");

  for (const value of values) {
    url.searchParams.append(param, value);
  }

  url.searchParams.set("limit", String(values.length));

  return url.pathname + url.search;
}

export const batchRoutes = hono().post(
  "/",
  validator("json", BatchRequest),
  async (c) => {
    const { requests } = c.req.valid("json");
    const env = { ...c.env, container: c.var.container };
    const headers = new Headers(c.req.raw.headers);
    headers.delete("content-type");
    headers.delete("content-length");

    async function runSubRequest(
      path: string,
      index: number,
      resolvedPath?: string
    ): Promise<SubResult> {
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

      const payload: BatchSubResponse = {
        index,
        status: response.status,
        headers: [...response.headers].filter(
          ([name]) => name === "content-type"
        ),
        body: body || null,
      };

      if (resolvedPath) {
        payload.path = resolvedPath;
      }

      return {
        setCookies:
          url.pathname === "/api/auth/get-session"
            ? response.headers.getSetCookie()
            : [],
        payload,
      };
    }

    const promises: Promise<SubResult>[] = [];

    for (const [index, { path, after }] of requests.entries()) {
      if (after && after.index < index) {
        const parentPromise = promises[after.index]!;
        promises.push(
          parentPromise.then(async (parent) => {
            if (parent.payload.status !== 200) {
              return {
                setCookies: [],
                payload: {
                  index,
                  status: parent.payload.status,
                  headers: [["content-type", "application/json"]],
                  body: parent.payload.body,
                },
              };
            }

            const values = extractFollowUpValues(
              parent.payload.body,
              after.field
            );

            if (values.length === 0) {
              return {
                setCookies: [],
                payload: {
                  index,
                  status: 200,
                  headers: [["content-type", "application/json"]],
                  body: '{"items":[]}',
                },
              };
            }

            const resolvedPath = buildFollowUpPath(path, after.param, values);

            return await runSubRequest(resolvedPath, index, resolvedPath);
          })
        );
      } else {
        promises.push(runSubRequest(path, index));
      }
    }

    const responseHeaders = new Headers({
      "Content-Type": "application/x-ndjson",
    });

    const sessionIndex = requests.findIndex(
      ({ path, after }) =>
        !after && new URL(path, c.req.url).pathname === "/api/auth/get-session"
    );

    if (sessionIndex !== -1) {
      const { setCookies } = await promises[sessionIndex]!;

      for (const cookie of setCookies) {
        responseHeaders.append("set-cookie", cookie);
      }
    }

    const lines = new ReadableStream<Uint8Array>({
      async start(controller) {
        await Promise.all(
          promises.map(async (promise) => {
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
