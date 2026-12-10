import type { ResourceSelect } from "@server/lib/db/schema";
import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { effectRow } from "@test/kit/factories/effect";
import { executionRow } from "@test/kit/factories/execution";
import { githubConnectionRow } from "@test/kit/factories/github-connection";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { projectRepositoryRow } from "@test/kit/factories/project-repository";
import { repositoryRow } from "@test/kit/factories/repository";
import { resourceRow } from "@test/kit/factories/resource";
import { resourceActivityRow } from "@test/kit/factories/resource-activity";
import { taskRow } from "@test/kit/factories/task";
import type { inserter } from "@test/kit/insert";
import { pullRequestClosedPayload } from "@test/kit/payloads/github/pull-request";
import { pullRequestReviewSubmittedPayload } from "@test/kit/payloads/github/pull-request-review";
import { expect, test } from "@test/kit/test";

type Review = ReturnType<typeof pullRequestReviewSubmittedPayload>["review"];

async function insertKnownPullRequest(
  insert: ReturnType<typeof inserter>,
  review: Partial<Review>,
  known: Partial<ResourceSelect>
) {
  const connection = await insert(githubConnectionRow);
  const repository = await insert(repositoryRow);
  const project = await insert(projectRow, { ciRepositoryId: repository.id });

  await insert(projectRepositoryRow, {
    projectId: project.id,
    repositoryId: repository.id,
  });

  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
    ciRepositoryId: repository.id,
  });

  const delivered = pullRequestReviewSubmittedPayload();

  const sent = pullRequestReviewSubmittedPayload({
    review: { ...delivered.review, ...review },
    repository: {
      ...delivered.repository,
      id: Number(repository.externalId),
      full_name: repository.path,
    },
    installation: {
      ...delivered.installation!,
      id: connection.settings.installationId,
    },
  });

  const externalId = `${repository.externalId}#${sent.pull_request.number}`;
  const task = await insert(taskRow, { automationId: automation.id });
  const execution = await insert(executionRow, { taskId: task.id });

  await insert(effectRow, {
    automationId: automation.id,
    taskId: task.id,
    agentId: agent.id,
    executionId: execution.id,
    externalId,
  });

  const resource = await insert(resourceRow, {
    repositoryId: repository.id,
    externalId,
    ...known,
  });

  const opened = await insert(resourceActivityRow, {
    resourceId: resource.id,
  });

  return {
    sent,
    resource,
    opened,
    repository,
    project,
    agent,
    automation,
    task,
    execution,
  };
}

test("a submitted review shows its verdict on the pull request", async ({
  db,
  insert,
  clock,
  github,
}) => {
  const { sent, resource, opened } = await insertKnownPullRequest(
    insert,
    {},
    { state: "open" }
  );

  await github.send("pull_request_review", sent, "delivery-4");

  const activities = await db.query.resourceActivityTable.findMany({
    orderBy: { at: "asc" },
  });

  expect(await db.query.resourceTable.findMany()).toEqual([
    {
      ...resource,
      presentation: {
        url: sent.pull_request.html_url,
        label: `#${sent.pull_request.number}`,
        title: sent.pull_request.title,
      },
      updatedAt: new Date(sent.pull_request.updated_at),
    },
  ]);

  expect(activities).toEqual([
    opened,
    {
      id: activities[1]!.id,
      resourceId: resource.id,
      eventId: "github:github.com:delivery-4",
      type: "approved",
      authoredIntegration: "github",
      authoredHost: "github.com",
      authoredKind: "review",
      authoredExternalId: String(sent.review.id),
      actor: {
        name: sent.sender.login,
        avatarUrl: `https://github.com/${sent.sender.login}.png`,
        url: `https://github.com/${sent.sender.login}`,
      },
      at: clock.now,
    },
  ]);
});

test("a review that only groups inline comments, delivered after the merge, adds no comment and keeps the pull request merged", async ({
  db,
  insert,
  github,
}) => {
  const { sent, resource, opened } = await insertKnownPullRequest(
    insert,
    { state: "commented", body: null },
    {
      state: "merged",
      updatedAt: new Date(pullRequestClosedPayload().pull_request.updated_at),
    }
  );

  await github.send("pull_request_review", sent, "delivery-4");

  expect(await db.query.resourceTable.findMany()).toEqual([resource]);

  expect(await db.query.resourceActivityTable.findMany()).toEqual([opened]);
});

test("a review that Yapir records after GitHub delivers it shows the agent that wrote it", async ({
  page,
  insert,
  clock,
  github,
}) => {
  const {
    sent,
    resource,
    repository,
    project,
    agent,
    automation,
    task,
    execution,
  } = await insertKnownPullRequest(insert, {}, { state: "open" });

  await github.send("pull_request_review", sent, "delivery-4");

  await insert(effectRow, {
    automationId: automation.id,
    taskId: task.id,
    agentId: agent.id,
    executionId: execution.id,
    kind: "review",
    externalId: String(sent.review.id),
  });

  const response = await page.request.get(
    `/api/work-items?projectId=${project.id}`
  );

  expect(await response.json()).toEqual({
    items: [
      {
        id: resource.id,
        root: {
          id: resource.id,
          type: "change_request",
          state: "open",
          repository: {
            id: repository.id,
            provider: repository.provider,
            host: repository.host,
            path: repository.path,
          },
          label: `#${sent.pull_request.number}`,
          title: sent.pull_request.title,
          url: sent.pull_request.html_url,
          activities: [
            {
              type: "opened",
              actor: { name: agent.name, agentId: agent.id },
              at: "2026-08-31T09:08:00.000Z",
            },
            {
              type: "approved",
              actor: { name: agent.name, agentId: agent.id },
              at: clock.now.toISOString(),
            },
          ],
        },
        changeRequests: [],
        updatedAt: clock.now.toISOString(),
        taskIds: [task.id],
      },
    ],
  });
});
