import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { effectRow } from "@test/kit/factories/effect";
import { executionRow } from "@test/kit/factories/execution";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { repositoryRow } from "@test/kit/factories/repository";
import { resourceRow } from "@test/kit/factories/resource";
import { resourceActivityRow } from "@test/kit/factories/resource-activity";
import { taskRow } from "@test/kit/factories/task";
import { taskAssociationRow } from "@test/kit/factories/task-association";
import type { inserter } from "@test/kit/insert";
import { expect, test } from "@test/kit/test";

async function insertTask(insert: ReturnType<typeof inserter>) {
  const project = await insert(projectRow);
  const repository = await insert(repositoryRow);
  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
  });

  const task = await insert(taskRow, { automationId: automation.id });
  const execution = await insert(executionRow, { taskId: task.id });

  return { project, repository, agent, automation, task, execution };
}

const playground = {
  id: "01960000-0000-7000-8000-000000000201",
  provider: "github",
  host: "github.com",
  path: "yapir-ai/playground",
};

const alice = { name: "Alice" };
const bob = { name: "Bob" };
const bot = { name: "yapir-bot[bot]" };

test("lists an issue with the change request that an agent opened for it, and what actors did on them", async ({
  page,
  insert,
}) => {
  const { project, repository, agent, automation, task, execution } =
    await insertTask(insert);

  const issue = await insert(resourceRow, {
    repositoryId: repository.id,
    kind: "issue",
    externalId: "1001#1",
    type: "issue",
    state: "closed",
    presentation: {
      label: "#1",
      title: "Export the report",
      url: "https://github.com/yapir-ai/playground/issues/1",
    },
    createdAt: new Date("2026-08-31T09:05:00Z"),
  });

  const changeRequest = await insert(resourceRow, {
    id: "01960000-0000-7000-8000-000000000911",
    repositoryId: repository.id,
    externalId: "1001#2",
    type: "change_request",
    state: "merged",
    presentation: {
      label: "#2",
      title: "Add the report export",
      url: "https://github.com/yapir-ai/playground/pull/2",
    },
    createdAt: new Date("2026-08-31T09:40:00Z"),
  });

  await insert(resourceActivityRow, [
    {
      id: "01960000-0000-7000-8000-000000000921",
      resourceId: issue.id,
      eventId: "github:github.com:delivery-1",
      type: "opened",
      actor: alice,
      at: new Date("2026-08-31T09:00:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000922",
      resourceId: issue.id,
      eventId: "github:github.com:delivery-2",
      type: "commented",
      actor: bob,
      at: new Date("2026-08-31T09:05:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000923",
      resourceId: changeRequest.id,
      eventId: "github:github.com:delivery-3",
      type: "merged",
      actor: bob,
      at: new Date("2026-08-31T09:40:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000924",
      resourceId: changeRequest.id,
      eventId: "github:github.com:delivery-4",
      type: "approved",
      actor: bob,
      at: new Date("2026-08-31T09:30:00Z"),
    },
    {
      id: "01960000-0000-7000-8000-000000000925",
      resourceId: changeRequest.id,
      eventId: "github:github.com:delivery-5",
      type: "opened",
      actor: bot,
      at: new Date("2026-08-31T09:21:00Z"),
    },
  ]);

  await insert(taskAssociationRow, [
    {
      automationId: automation.id,
      taskId: task.id,
      kind: "issue",
      externalId: "1001#1",
      presentation: { label: "#1" },
    },
    {
      automationId: automation.id,
      taskId: task.id,
      externalId: "1001#2",
      presentation: { label: "#2" },
    },
  ]);

  await insert(effectRow, {
    automationId: automation.id,
    taskId: task.id,
    agentId: agent.id,
    executionId: execution.id,
    externalId: "1001#2",
    createdAt: new Date("2026-08-31T09:20:00Z"),
  });

  const response = await page.request.get(
    `/api/work-items?projectId=${project.id}`
  );

  expect(response.status()).toBe(200);

  expect(await response.json()).toEqual({
    items: [
      {
        id: issue.id,
        root: {
          id: issue.id,
          type: "issue",
          state: "closed",
          repository: playground,
          label: "#1",
          title: "Export the report",
          url: "https://github.com/yapir-ai/playground/issues/1",
          activities: [
            { type: "opened", actor: alice, at: "2026-08-31T09:00:00.000Z" },
            { type: "commented", actor: bob, at: "2026-08-31T09:05:00.000Z" },
          ],
        },
        changeRequests: [
          {
            id: changeRequest.id,
            type: "change_request",
            state: "merged",
            repository: playground,
            label: "#2",
            title: "Add the report export",
            url: "https://github.com/yapir-ai/playground/pull/2",
            activities: [
              {
                type: "opened",
                actor: { name: "Reviewer", agentId: agent.id },
                at: "2026-08-31T09:20:00.000Z",
              },
              {
                type: "approved",
                actor: bob,
                at: "2026-08-31T09:30:00.000Z",
              },
              { type: "merged", actor: bob, at: "2026-08-31T09:40:00.000Z" },
            ],
          },
        ],
        updatedAt: "2026-08-31T09:40:00.000Z",
        taskIds: [task.id],
      },
    ],
  });
});

test("lists a change request whose task is associated with no issue as a work item of its own", async ({
  page,
  insert,
}) => {
  const { project, repository, agent, automation, task, execution } =
    await insertTask(insert);

  const changeRequest = await insert(resourceRow, {
    repositoryId: repository.id,
    externalId: "1001#2",
    presentation: { label: "#2" },
  });

  await insert(taskAssociationRow, {
    automationId: automation.id,
    taskId: task.id,
    externalId: "1001#2",
    presentation: { label: "#2" },
  });

  await insert(effectRow, {
    automationId: automation.id,
    taskId: task.id,
    agentId: agent.id,
    executionId: execution.id,
    externalId: "1001#2",
    createdAt: new Date("2026-08-31T09:20:00Z"),
  });

  const response = await page.request.get(
    `/api/work-items?projectId=${project.id}`
  );

  expect(await response.json()).toEqual({
    items: [
      {
        id: changeRequest.id,
        root: {
          id: changeRequest.id,
          type: "change_request",
          state: "open",
          repository: playground,
          label: "#2",
          activities: [
            {
              type: "opened",
              actor: { name: "Reviewer", agentId: agent.id },
              at: "2026-08-31T09:20:00.000Z",
            },
          ],
        },
        changeRequests: [],
        updatedAt: "2026-08-31T09:20:00.000Z",
        taskIds: [task.id],
      },
    ],
  });
});

test.describe("lists a change request as a work item of its own", () => {
  const cases = [
    {
      name: "when its task opened the issue itself",
      given: { issueByTask: true, secondIssue: false },
      roots: ["#2", "#1"],
    },
    {
      name: "when its task works on two issues",
      given: { issueByTask: false, secondIssue: true },
      roots: ["#2", "#3", "#1"],
    },
  ] as const;

  for (const { name, given, roots } of cases) {
    test(name, async ({ page, insert }) => {
      const { project, repository, agent, automation, task, execution } =
        await insertTask(insert);

      const effect = {
        automationId: automation.id,
        taskId: task.id,
        agentId: agent.id,
        executionId: execution.id,
      };

      const association = { automationId: automation.id, taskId: task.id };

      await insert(resourceRow, [
        {
          id: "01960000-0000-7000-8000-000000000911",
          repositoryId: repository.id,
          externalId: "1001#1",
          type: "issue",
          presentation: { label: "#1" },
          createdAt: new Date("2026-08-31T09:00:00Z"),
        },
        {
          id: "01960000-0000-7000-8000-000000000912",
          repositoryId: repository.id,
          externalId: "1001#2",
          presentation: { label: "#2" },
        },
      ]);

      await insert(taskAssociationRow, [
        { ...association, externalId: "1001#1" },
        { ...association, externalId: "1001#2" },
      ]);

      await insert(effectRow, {
        ...effect,
        externalId: "1001#2",
        createdAt: new Date("2026-08-31T09:20:00Z"),
      });

      if (given.issueByTask) {
        await insert(effectRow, {
          ...effect,
          externalId: "1001#1",
          createdAt: new Date("2026-08-31T09:00:00Z"),
        });
      }

      if (given.secondIssue) {
        await insert(resourceRow, {
          id: "01960000-0000-7000-8000-000000000913",
          repositoryId: repository.id,
          externalId: "1001#3",
          type: "issue",
          presentation: { label: "#3" },
          createdAt: new Date("2026-08-31T09:10:00Z"),
        });

        await insert(taskAssociationRow, {
          ...association,
          externalId: "1001#3",
        });
      }

      const response = await page.request.get(
        `/api/work-items?projectId=${project.id}`
      );

      expect(await response.json()).toEqual({
        items: roots.map((label) =>
          expect.objectContaining({
            root: expect.objectContaining({ label }),
            changeRequests: [],
          })
        ),
      });
    });
  }
});

test.describe("lists no work item", () => {
  const cases = [
    {
      name: "to a user who is not a member of the project",
      client: "outsider",
      projectId: "01960000-0000-7000-8000-000000000501",
      status: 200,
      body: { items: [] },
    },
    {
      name: "for a project ID that is not valid",
      client: "page",
      projectId: "playground",
      status: 400,
      body: expect.objectContaining({ success: false }),
    },
  ] as const;

  for (const { name, client, projectId, status, body } of cases) {
    test(name, async ({ page, outsider, insert }) => {
      const { repository, automation, task } = await insertTask(insert);

      await insert(resourceRow, { repositoryId: repository.id });

      await insert(taskAssociationRow, {
        automationId: automation.id,
        taskId: task.id,
      });

      const response = await (client === "page" ? page.request : outsider).get(
        `/api/work-items?projectId=${projectId}`
      );

      expect(response.status()).toBe(status);
      expect(await response.json()).toEqual(body);
    });
  }
});
