import { BatchSubResponseSchema } from "@server/lib/batch/batch.dto";
import type { BatchSubResponse } from "@server/lib/batch/batch.dto";
import { projectRow } from "@test/kit/factories/project";
import { expect, test } from "@test/kit/test";

function parseNdjson(text: string): BatchSubResponse[] {
  return text
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => BatchSubResponseSchema.parse(JSON.parse(line)))
    .toSorted((a, b) => a.index - b.index);
}

test("runs multiple read requests in one batch and preserves each sub-response status and body", async ({
  page,
  insert,
}) => {
  const project = await insert(projectRow);

  const response = await page.request.post("/api/batch", {
    data: {
      requests: [
        { path: "/api/projects?offset=0&limit=100" },
        { path: "/api/projects/01960000-0000-7000-8000-000000000999" },
        { path: "/api/health" },
      ],
    },
  });

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/x-ndjson");

  const items = parseNdjson(await response.text());

  expect(items.map(({ index, status }) => ({ index, status }))).toEqual([
    { index: 0, status: 200 },
    { index: 1, status: 404 },
    { index: 2, status: 200 },
  ]);
  expect(JSON.parse(items[0]!.body!)).toEqual({
    items: [
      {
        id: project.id,
        name: project.name,
        instructions: project.instructions,
        ciRepositoryId: project.ciRepositoryId,
        deletedAt: null,
      },
    ],
  });
  expect(JSON.parse(items[1]!.body!)).toEqual({
    title: "PROJECT_NOT_FOUND",
    status: 404,
    detail: "Project could not be found",
  });
  expect(JSON.parse(items[2]!.body!)).toEqual({ ok: true });
});

test("enforces authentication per sub-request when called without a session", async ({
  request,
}) => {
  const response = await request.post("/api/batch", {
    data: {
      requests: [{ path: "/api/health" }, { path: "/api/projects" }],
    },
  });

  expect(response.status()).toBe(200);

  const items = parseNdjson(await response.text());

  expect(items.map(({ index, status }) => ({ index, status }))).toEqual([
    { index: 0, status: 200 },
    { index: 1, status: 401 },
  ]);
  expect(JSON.parse(items[0]!.body!)).toEqual({ ok: true });
  expect(JSON.parse(items[1]!.body!)).toEqual({
    title: "UNAUTHENTICATED",
    status: 401,
    detail: "Sign in to access this resource",
  });
});

const invalidPayloads = {
  "empty list": { requests: [] },
  "recursive batch path": { requests: [{ path: "/api/batch" }] },
  "path traversal outside /api/": { requests: [{ path: "/api/../health" }] },
  "non-api path": { requests: [{ path: "https://example.com/api/health" }] },
};

for (const [label, data] of Object.entries(invalidPayloads)) {
  test(`rejects an invalid batch payload (${label})`, async ({ request }) => {
    const response = await request.post("/api/batch", { data });

    expect(response.status()).toBe(400);
  });
}
