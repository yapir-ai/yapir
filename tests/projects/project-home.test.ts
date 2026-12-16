import {
  projectRepositoryTable,
  resourceTable,
  taskTable,
} from "@server/lib/db/schema";
import type { AutomationSelect, TaskSelect } from "@server/lib/db/schema";
import { hashSecret } from "@server/lib/executions/execution-secret";
import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { effectRow } from "@test/kit/factories/effect";
import { executionRow } from "@test/kit/factories/execution";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { projectRepositoryRow } from "@test/kit/factories/project-repository";
import { repositoryRow } from "@test/kit/factories/repository";
import { resourceRow } from "@test/kit/factories/resource";
import { resourceActivityRow } from "@test/kit/factories/resource-activity";
import { taskRow } from "@test/kit/factories/task";
import { taskAssociationRow } from "@test/kit/factories/task-association";
import type { inserter } from "@test/kit/insert";
import { expect, test } from "@test/kit/test";
import { eq } from "drizzle-orm";

const gitlab = { integration: "gitlab", host: "gitlab.com" };

async function insertBlockedTask(
  insert: ReturnType<typeof inserter>,
  automationOverride: Partial<AutomationSelect> = {},
  taskOverride: Partial<TaskSelect> = {}
) {
  const project = await insert(projectRow);

  const repository = await insert(repositoryRow, {
    provider: "gitlab",
    host: "gitlab.com",
    path: "acme/shop",
  });

  await insert(projectRepositoryRow, {
    projectId: project.id,
    repositoryId: repository.id,
  });

  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
    ...automationOverride,
  });

  const blocked = await insert(taskRow, {
    automationId: automation.id,
    state: "blocked",
    consecutiveFailures: 3,
    stateChangedAt: new Date("2026-09-01T08:00:00Z"),
    ...taskOverride,
  });

  await insert(executionRow, {
    taskId: blocked.id,
    outcome: "failed",
    agentId: agent.id,
    error: "401 from the model provider\nThe agent stopped.",
  });

  const promo = await insert(resourceRow, {
    ...gitlab,
    repositoryId: repository.id,
    kind: "merge_request",
    externalId: "4101#3",
    presentation: { label: "!3", title: "Apply promo codes" },
    createdAt: new Date("2026-09-01T07:00:00Z"),
  });

  await insert(resourceActivityRow, {
    resourceId: promo.id,
    eventId: "gitlab:gitlab.com:delivery-3",
    actor: { name: "Alice" },
    at: new Date("2026-09-01T07:00:00Z"),
  });

  await insert(taskAssociationRow, {
    ...gitlab,
    automationId: automation.id,
    taskId: blocked.id,
    kind: "merge_request",
    externalId: "4101#3",
    presentation: { label: "!3" },
  });

  return { project, repository, agent, automation, blocked, promo };
}

test("shows the metrics of the last 30 days, the blocked work, and the open and done work items", async ({
  page,
  insert,
  clock,
}) => {
  const { project, repository, agent, automation } =
    await insertBlockedTask(insert);

  const implemented = await insert(taskRow, {
    id: "01960000-0000-7000-8000-000000000602",
    automationId: automation.id,
  });

  const opener = await insert(executionRow, {
    id: "01960000-0000-7000-8000-000000000702",
    taskId: implemented.id,
    agentId: agent.id,
    cost: 1.25,
  });

  await insert(resourceRow, {
    ...gitlab,
    id: "01960000-0000-7000-8000-000000000911",
    repositoryId: repository.id,
    externalId: "4101#1",
    type: "issue",
    state: "closed",
    presentation: { label: "#1", title: "Export the report" },
    createdAt: new Date("2026-09-01T08:00:00Z"),
  });

  const export_ = await insert(resourceRow, {
    ...gitlab,
    id: "01960000-0000-7000-8000-000000000912",
    repositoryId: repository.id,
    kind: "merge_request",
    externalId: "4101#2",
    state: "merged",
    presentation: { label: "!2", title: "Add the report export" },
    createdAt: new Date("2026-09-01T08:00:00Z"),
  });

  await insert(taskAssociationRow, [
    {
      ...gitlab,
      automationId: automation.id,
      taskId: implemented.id,
      externalId: "4101#1",
      presentation: { label: "#1" },
    },
    {
      ...gitlab,
      automationId: automation.id,
      taskId: implemented.id,
      kind: "merge_request",
      externalId: "4101#2",
      presentation: { label: "!2" },
    },
  ]);

  await insert(effectRow, {
    ...gitlab,
    automationId: automation.id,
    taskId: implemented.id,
    agentId: agent.id,
    executionId: opener.id,
    kind: "merge_request",
    externalId: "4101#2",
    createdAt: new Date("2026-08-31T12:00:00Z"),
  });

  await insert(resourceActivityRow, {
    id: "01960000-0000-7000-8000-000000000922",
    resourceId: export_.id,
    eventId: "gitlab:gitlab.com:delivery-2",
    type: "merged",
    actor: { name: "Bob" },
    at: new Date("2026-09-01T08:00:00Z"),
  });

  const running = await insert(taskRow, {
    id: "01960000-0000-7000-8000-000000000603",
    automationId: automation.id,
    state: "running",
  });

  await insert(executionRow, {
    id: "01960000-0000-7000-8000-000000000703",
    taskId: running.id,
    outcome: null,
    agentId: agent.id,
    tokenHash: hashSecret("execution-token"),
    leaseExpiresAt: new Date("2026-09-01T10:05:00Z"),
    endedAt: null,
  });

  const refund = await insert(resourceRow, {
    ...gitlab,
    id: "01960000-0000-7000-8000-000000000913",
    repositoryId: repository.id,
    externalId: "4101#4",
    type: "issue",
    presentation: { label: "#4", title: "Refund twice" },
    createdAt: new Date("2026-09-01T09:00:00Z"),
  });

  await insert(resourceActivityRow, {
    id: "01960000-0000-7000-8000-000000000923",
    resourceId: refund.id,
    eventId: "gitlab:gitlab.com:delivery-4",
    actor: { name: "Alice" },
    at: new Date("2026-09-01T09:00:00Z"),
  });

  await insert(taskAssociationRow, {
    ...gitlab,
    automationId: automation.id,
    taskId: running.id,
    externalId: "4101#4",
    presentation: { label: "#4" },
  });

  await page.clock.setFixedTime(clock.now);
  await page.goto(`/projects/${project.id}`);

  await expect(page.getByRole("main")).toMatchAriaSnapshot(`
    - heading "Last 30 days" [level=2]
    - link "View metrics"
    - term: Cost
    - definition: $1.25
    - term: Executions
    - definition: "3"
    - term:
      - text: Change requests
    - definition: "1"
    - term: Comments
    - definition: "0"
    - heading "Needs attention" [level=2]
    - text: "1"
    - list "Needs attention":
      - /children: equal
      - listitem:
        - link "Apply promo codes"
        - text: "!3"
        - paragraph: Reviewer failed · 401 from the model provider
        - time: 2 hr. ago
        - button "Dismiss"
    - heading "Open" [level=2]
    - text: "1"
    - list "Open":
      - /children: equal
      - listitem:
        - link "Refund twice"
        - text: "#4"
        - paragraph: "Alice opened #4 · Reviewer running"
        - time: 1 hr. ago
    - heading "Done" [level=2]
    - text: "1"
    - list "Done":
      - /children: equal
      - listitem:
        - link "Export the report"
        - text: "#1 → !2"
        - paragraph: Bob merged !2
        - time: 2 hr. ago
  `);
});

test("shows a new activity of a work item without a reload", async ({
  page,
  db,
  insert,
  clock,
}) => {
  const { project, promo } = await insertBlockedTask(
    insert,
    {},
    { state: "idle" }
  );

  await page.clock.install({ time: clock.now });
  await page.goto(`/projects/${project.id}`);

  await expect(page.getByRole("list", { name: "Open" })).toMatchAriaSnapshot(`
    - listitem:
      - paragraph: Alice opened !3
  `);

  await db
    .update(resourceTable)
    .set({ state: "merged" })
    .where(eq(resourceTable.id, promo.id));

  await insert(resourceActivityRow, {
    id: "01960000-0000-7000-8000-000000000924",
    resourceId: promo.id,
    eventId: "gitlab:gitlab.com:delivery-5",
    type: "merged",
    actor: { name: "Bob" },
    at: clock.now,
  });

  await page.clock.runFor(15_000);

  await expect(page.getByRole("list", { name: "Done" })).toMatchAriaSnapshot(`
    - listitem:
      - paragraph: Bob merged !3
  `);
});

test("shows a task that became blocked without a reload", async ({
  page,
  db,
  insert,
  clock,
}) => {
  const { project, blocked } = await insertBlockedTask(
    insert,
    {},
    { state: "idle" }
  );

  await page.clock.install({ time: clock.now });
  await page.goto(`/projects/${project.id}`);

  await expect(page.getByRole("heading", { name: "Open" })).toBeVisible();

  await db
    .update(taskTable)
    .set({ state: "blocked", stateChangedAt: clock.now })
    .where(eq(taskTable.id, blocked.id));

  await page.clock.runFor(15_000);

  await expect(page.getByRole("list", { name: "Needs attention" }))
    .toMatchAriaSnapshot(`
    - listitem:
      - link "Apply promo codes"
      - text: "!3"
      - paragraph: Reviewer failed · 401 from the model provider
  `);
});

test("dismissing a blocked task removes it from the page and stops it", async ({
  page,
  db,
  insert,
  clock,
}) => {
  const { project, blocked } = await insertBlockedTask(insert);

  await page.clock.setFixedTime(clock.now);
  await page.goto(`/projects/${project.id}`);

  const attention = page.getByRole("list", { name: "Needs attention" });
  await attention.getByRole("button", { name: "Dismiss" }).click();

  await expect(attention).toBeHidden();

  await expect(page.getByRole("list", { name: "Open" })).toMatchAriaSnapshot(`
    - listitem:
      - link "Apply promo codes"
  `);

  expect(await db.query.taskTable.findMany()).toEqual([
    { ...blocked, state: "stopped", stateChangedAt: clock.now },
  ]);
});

test("opening a blocked work item shows its history and the full error of its task", async ({
  page,
  insert,
  clock,
}) => {
  const { project } = await insertBlockedTask(insert);

  await page.clock.setFixedTime(clock.now);
  await page.goto(`/projects/${project.id}`);
  await page.getByRole("link", { name: "Apply promo codes" }).click();

  await expect(page.getByRole("region", { name: "Apply promo codes" }))
    .toMatchAriaSnapshot(`
    - heading "Apply promo codes" [level=2]
    - text: Open !3
    - link "Close"
    - list "History":
      - listitem:
        - text: Alice opened !3
        - time: 3 hr. ago
    - heading "Yapir tasks" [level=2]
    - list:
      - listitem:
        - link "Review pull requests"
        - text: Blocked
        - button "Dismiss"
        - code: 401 from the model provider The agent stopped.
  `);
});

test("separates the review rounds of a change request in its history", async ({
  page,
  insert,
  clock,
}) => {
  const { project, promo } = await insertBlockedTask(insert);

  const reviewer = { name: "Bob" };
  const author = { name: "Alice" };

  await insert(resourceActivityRow, [
    {
      id: "01960000-0000-7000-8000-000000000931",
      resourceId: promo.id,
      eventId: "gitlab:gitlab.com:delivery-6",
      type: "commented",
      actor: reviewer,
      at: new Date("2026-09-01T08:00:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000932",
      resourceId: promo.id,
      eventId: "gitlab:gitlab.com:delivery-7",
      type: "commented",
      actor: reviewer,
      at: new Date("2026-09-01T08:05:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000933",
      resourceId: promo.id,
      eventId: "gitlab:gitlab.com:delivery-8",
      type: "pushed",
      actor: author,
      at: new Date("2026-09-01T08:10:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000934",
      resourceId: promo.id,
      eventId: "gitlab:gitlab.com:delivery-9",
      type: "pushed",
      actor: author,
      at: new Date("2026-09-01T08:15:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000935",
      resourceId: promo.id,
      eventId: "gitlab:gitlab.com:delivery-10",
      type: "commented",
      actor: reviewer,
      at: new Date("2026-09-01T08:20:00Z"),
    },
  ]);

  await page.clock.setFixedTime(clock.now);
  await page.goto(`/projects/${project.id}`);
  await page.getByRole("link", { name: "Apply promo codes" }).click();

  await expect(page.getByRole("list", { name: "History" }))
    .toMatchAriaSnapshot(`
    - /children: equal
    - listitem:
      - text: Alice opened !3
    - listitem:
      - text: Bob left 2 comments on !3
    - listitem:
      - text: Alice pushed to !3
    - listitem:
      - text: Bob left 1 comment on !3
  `);
});

test("keeps the reference and the time of a work item with a long title on a narrow screen", async ({
  page,
  db,
  insert,
  clock,
}) => {
  const { project, promo } = await insertBlockedTask(
    insert,
    {},
    { state: "idle" }
  );

  await db
    .update(resourceTable)
    .set({
      presentation: { label: "!3", title: "Apply promo codes ".repeat(8) },
    })
    .where(eq(resourceTable.id, promo.id));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(clock.now);
  await page.goto(`/projects/${project.id}`);

  const open = page.getByRole("list", { name: "Open" });

  await expect(open.getByText("!3", { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(open.getByRole("time")).toBeInViewport({ ratio: 1 });
});

test("keeps the repository of a work item after the repository leaves the project", async ({
  page,
  db,
  insert,
  clock,
}) => {
  const { project } = await insertBlockedTask(insert, {}, { state: "idle" });

  await db.delete(projectRepositoryTable);

  await page.clock.setFixedTime(clock.now);
  await page.goto(`/projects/${project.id}`);

  await expect(page.getByRole("list", { name: "Open" })).toMatchAriaSnapshot(`
    - listitem:
      - text: "!3 · acme/shop"
      - paragraph: Alice opened !3
  `);

  await page.getByRole("link", { name: "Apply promo codes" }).click();

  await expect(
    page
      .getByRole("region", { name: "Apply promo codes" })
      .getByTitle("gitlab.com · !3")
  ).toBeVisible();
});

test("shows the work of a project whose automations were deleted", async ({
  page,
  insert,
  clock,
}) => {
  const { project } = await insertBlockedTask(insert, {
    deletedAt: new Date("2026-09-01T09:00:00Z"),
  });

  await page.clock.setFixedTime(clock.now);
  await page.goto(`/projects/${project.id}`);

  await expect(page.getByRole("list", { name: "Needs attention" }))
    .toMatchAriaSnapshot(`
    - listitem:
      - link "Apply promo codes"
      - text: "!3"
      - paragraph: Reviewer failed · 401 from the model provider
  `);

  await expect(page.getByText("No automations yet")).toBeHidden();
});

test("leads to the creation of an automation when a project has no automation and no work", async ({
  page,
  insert,
}) => {
  const project = await insert(projectRow);

  await page.goto(`/projects/${project.id}`);

  await expect(page.getByText("No automations yet")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Start from an agent" })
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Create automation" })
  ).toBeVisible();
});
