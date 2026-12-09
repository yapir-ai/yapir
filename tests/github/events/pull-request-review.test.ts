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
import { pullRequestReviewSubmittedPayload } from "@test/kit/payloads/github/pull-request-review";
import { expect, test } from "@test/kit/test";

type Review = ReturnType<typeof pullRequestReviewSubmittedPayload>["review"];

async function insertKnownPullRequest(
  insert: ReturnType<typeof inserter>,
  review: Partial<Review>,
  state: ResourceSelect["state"]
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
    state,
  });

  const opened = await insert(resourceActivityRow, {
    resourceId: resource.id,
  });

  return { sent, resource, opened };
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
    "open"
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
    },
  ]);

  expect(activities).toEqual([
    opened,
    {
      id: activities[1]!.id,
      resourceId: resource.id,
      eventId: "github:github.com:delivery-4",
      type: "approved",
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
    "merged"
  );

  await github.send("pull_request_review", sent, "delivery-4");

  expect(await db.query.resourceTable.findMany()).toEqual([
    {
      ...resource,
      presentation: {
        url: sent.pull_request.html_url,
        label: `#${sent.pull_request.number}`,
        title: sent.pull_request.title,
      },
    },
  ]);

  expect(await db.query.resourceActivityTable.findMany()).toEqual([opened]);
});
