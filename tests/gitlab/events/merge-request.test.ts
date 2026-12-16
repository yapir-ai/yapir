import { effectRow } from "@test/kit/factories/effect";
import { gitlabApiBot } from "@test/kit/gitlab-api";
import { insertGitlabMergeRequestTasks } from "@test/kit/gitlab-merge-request-tasks";
import {
  gitlabHeadSha,
  mergeRequestApprovedPayload,
} from "@test/kit/payloads/gitlab/merge-request";
import { expect, test } from "@test/kit/test";

test("a person who approves a merge request shows on it, after an agent approved the same commit", async ({
  db,
  insert,
  clock,
  gitlab,
}) => {
  const { connection, resource, reviewer } =
    await insertGitlabMergeRequestTasks(insert);

  await insert(effectRow, {
    automationId: reviewer.automation.id,
    taskId: reviewer.task.id,
    agentId: reviewer.agent.id,
    executionId: reviewer.execution.id,
    integration: "gitlab",
    host: "gitlab.com",
    kind: "approval",
    externalId: `1001#7@${gitlabHeadSha}:${gitlabApiBot.id}`,
  });

  const sent = mergeRequestApprovedPayload();
  await gitlab.send(connection, sent, "delivery-1");

  const activities = await db.query.resourceActivityTable.findMany({
    with: { effect: true },
  });

  expect(activities).toEqual([
    {
      id: activities[0]!.id,
      resourceId: resource.id,
      eventId: "gitlab:gitlab.com:delivery-1",
      type: "approved",
      actor: {
        name: sent.user.name,
        avatarUrl: sent.user.avatar_url,
        url: `https://gitlab.com/${sent.user.username}`,
      },
      authoredIntegration: "gitlab",
      authoredHost: "gitlab.com",
      authoredKind: "approval",
      authoredExternalId: `1001#7@${gitlabHeadSha}:${sent.user.id}`,
      at: clock.now,
      effect: null,
    },
  ]);
});
