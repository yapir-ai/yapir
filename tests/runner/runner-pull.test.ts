import type { ExecutionSelect, TaskSelect } from "@server/lib/db/schema";
import { hashSecret } from "@server/lib/executions/execution-secret";
import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { effectRow } from "@test/kit/factories/effect";
import { executionRow } from "@test/kit/factories/execution";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { taskRow } from "@test/kit/factories/task";
import { taskEventRow } from "@test/kit/factories/task-event";
import type { inserter } from "@test/kit/insert";
import { holdRowLock, waitForLockWaiters } from "@test/kit/lock";
import { expect, test } from "@test/kit/test";

const token = "execution-token";

const comment = {
  integration: "github",
  host: "github.com",
  kind: "issue_comment",
  externalId: "9001",
};

async function insertClaimedTask(
  insert: ReturnType<typeof inserter>,
  override: {
    task?: Partial<TaskSelect>;
    execution?: Partial<ExecutionSelect>;
  } = {}
) {
  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });
  const project = await insert(projectRow);

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
  });

  const task = await insert(taskRow, {
    automationId: automation.id,
    state: "running",
    ...override.task,
  });

  const execution = await insert(executionRow, {
    taskId: task.id,
    outcome: null,
    tokenHash: hashSecret(token),
    leaseExpiresAt: new Date("2026-09-01T10:01:00Z"),
    startedAt: new Date("2026-09-01T09:59:00Z"),
    endedAt: null,
    ...override.execution,
  });

  return { agent, project, automation, task, execution };
}

test("a pull delivers the pending events into the current turn", async ({
  request,
  db,
  insert,
  clock,
}) => {
  const { task, execution } = await insertClaimedTask(insert);

  const pending = await insert(taskEventRow, {
    taskId: task.id,
    receivedAt: new Date("2026-09-01T09:59:30Z"),
  });

  const response = await request.post("/api/runner/pull", {
    headers: { authorization: `Bearer ${token}` },
    data: {},
  });

  expect(await response.json()).toEqual({
    attempt: "running",
    events: [pending.notification],
  });

  expect(await db.query.taskEventTable.findMany()).toEqual([
    { ...pending, state: "delivered", executionId: execution.id },
  ]);

  expect(await db.query.executionTable.findMany()).toEqual([
    {
      ...execution,
      leaseExpiresAt: new Date(clock.now.getTime() + 2 * 60_000),
    },
  ]);

  expect(await db.query.taskTable.findMany()).toEqual([task]);
});

test("a pull names the agent of another automation whose effect followed its event", async ({
  request,
  db,
  insert,
}) => {
  const { agent, project, task, execution } = await insertClaimedTask(insert);

  const otherAutomation = await insert(automationRow, {
    id: "01960000-0000-7000-8000-000000000402",
    agentId: agent.id,
    projectId: project.id,
  });

  const otherTask = await insert(taskRow, {
    id: "01960000-0000-7000-8000-000000000602",
    automationId: otherAutomation.id,
  });

  const otherExecution = await insert(executionRow, {
    id: "01960000-0000-7000-8000-000000000702",
    taskId: otherTask.id,
  });

  const pending = await insert(taskEventRow, {
    taskId: task.id,
    notification: {
      type: "github.issue_comment.created",
      data: {},
      author: null,
      authored: comment,
    },
  });

  await insert(effectRow, {
    ...comment,
    automationId: otherAutomation.id,
    taskId: otherTask.id,
    agentId: agent.id,
    agentName: "Implementer",
    executionId: otherExecution.id,
  });

  const response = await request.post("/api/runner/pull", {
    headers: { authorization: `Bearer ${token}` },
    data: {},
  });

  const author = {
    agentId: agent.id,
    agentName: "Implementer",
    automationId: otherAutomation.id,
    taskId: otherTask.id,
  };

  expect(await response.json()).toEqual({
    attempt: "running",
    events: [{ type: "github.issue_comment.created", data: {}, author }],
  });

  expect(await db.query.taskEventTable.findMany()).toEqual([
    {
      ...pending,
      notification: { ...pending.notification, author },
      state: "delivered",
      executionId: execution.id,
    },
  ]);
});

test("a pull leaves the event of an unknown author for 5 seconds, the time that its effect can take", async ({
  request,
  db,
  insert,
  clock,
}) => {
  const { task } = await insertClaimedTask(insert);

  const pending = await insert(taskEventRow, {
    taskId: task.id,
    notification: {
      type: "github.issue_comment.created",
      data: {},
      author: null,
      authored: comment,
    },
    receivedAt: clock.now,
  });

  const pull = async () =>
    await request.post("/api/runner/pull", {
      headers: { authorization: `Bearer ${token}` },
      data: {},
    });

  expect(await (await pull()).json()).toEqual({
    attempt: "running",
    events: [],
  });

  expect(await db.query.taskEventTable.findMany()).toEqual([pending]);

  await clock.skip(5000);

  expect(await (await pull()).json()).toEqual({
    attempt: "running",
    events: [{ type: "github.issue_comment.created", data: {}, author: null }],
  });
});

test("a pull after the end of the execution answers how it ended", async ({
  request,
  db,
  insert,
}) => {
  const { task, execution } = await insertClaimedTask(insert, {
    task: { state: "stopped" },
    execution: {
      outcome: "stopped",
      endedAt: new Date("2026-09-01T09:59:30Z"),
    },
  });

  const response = await request.post("/api/runner/pull", {
    headers: { authorization: `Bearer ${token}` },
    data: {},
  });

  expect(await response.json()).toEqual({ attempt: "stopped" });
  expect(await db.query.taskTable.findMany()).toEqual([task]);
  expect(await db.query.executionTable.findMany()).toEqual([execution]);
});

test("a pull that waits for the task renews the lease from the time it runs", async ({
  request,
  db,
  insert,
  clock,
}) => {
  const { task, execution } = await insertClaimedTask(insert);

  const release = await holdRowLock(db, "task", task.id);

  const pull = request.post("/api/runner/pull", {
    headers: { authorization: `Bearer ${token}` },
    data: {},
  });

  await waitForLockWaiters(db, 1);
  await clock.skip(90_000);
  await release();

  expect(await (await pull).json()).toEqual({ attempt: "running", events: [] });

  expect(await db.query.executionTable.findMany()).toEqual([
    {
      ...execution,
      leaseExpiresAt: new Date(clock.now.getTime() + 2 * 60_000),
    },
  ]);
});
