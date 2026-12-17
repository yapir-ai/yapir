import type { Page } from "@playwright/test";
import { effectRow } from "@test/kit/factories/effect";
import { gitlabApiBot, gitlabApiStaleSha } from "@test/kit/gitlab-api";
import { insertGitlabMergeRequestTasks } from "@test/kit/gitlab-merge-request-tasks";
import {
  gitlabHeadSha,
  mergeRequestApprovedPayload,
} from "@test/kit/payloads/gitlab/merge-request";
import { expect, test } from "@test/kit/test";
import { z } from "zod";

const tool = "gitlab_merge_request_approvals_approve";

const approve = (sha: string) => ({
  repository: "yapir/playground",
  merge_request_iid: 7,
  sha,
});

const approvals = {
  approved_by: [{ user: gitlabApiBot }],
  user_has_approved: true,
};

const WorkItems = z.object({
  items: z.array(
    z.object({ root: z.object({ activities: z.array(z.json()) }) })
  ),
});

async function activities(page: Page, projectId: string) {
  const response = await page.request.get(
    `/api/work-items?projectId=${projectId}`
  );

  const { items } = WorkItems.parse(await response.json());

  return items.flatMap(({ root }) => root.activities);
}

test("two agents that approve a merge request both show on it, when GitLab delivers the first approval before Yapir records it", async ({
  page,
  insert,
  db,
  clock,
  gitlab,
  gitlabApi,
  mcp,
}) => {
  const { connection, project, resource, reviewer, securityReviewer } =
    await insertGitlabMergeRequestTasks(insert);

  const deliveredAt = clock.now;
  await gitlabApi.allowApproval();

  await gitlab.send(
    connection,
    mergeRequestApprovedPayload({ user: gitlabApiBot }),
    "delivery-1"
  );

  expect(await mcp.call(reviewer.token, tool, approve(gitlabHeadSha))).toEqual(
    approvals
  );

  await clock.skip(60_000);

  expect(
    await mcp.call(securityReviewer.token, tool, approve(gitlabHeadSha))
  ).toEqual(approvals);

  expect(await activities(page, project.id)).toEqual([
    {
      type: "approved",
      actor: { name: "Reviewer", agentId: reviewer.agent.id },
      at: deliveredAt.toISOString(),
    },
    {
      type: "approved",
      actor: { name: "Security reviewer", agentId: securityReviewer.agent.id },
      at: clock.now.toISOString(),
    },
  ]);

  expect(
    await db.query.effectTable.findMany({ orderBy: { createdAt: "asc" } })
  ).toEqual(
    [
      { by: reviewer, approver: gitlabApiBot.id, createdAt: deliveredAt },
      {
        by: securityReviewer,
        approver: securityReviewer.agent.id,
        createdAt: clock.now,
      },
    ].map(({ by, approver, createdAt }) =>
      effectRow({
        automationId: by.automation.id,
        taskId: by.task.id,
        agentId: by.agent.id,
        agentName: by.agent.name,
        executionId: by.execution.id,
        integration: "gitlab",
        host: "gitlab.com",
        kind: "approval",
        externalId: `1001#7@${gitlabHeadSha}:${approver}`,
        presentation: resource.presentation,
        createdAt,
      })
    )
  );
});

test("an agent that approves again shows again for a new commit only", async ({
  page,
  insert,
  clock,
  gitlab,
  gitlabApi,
  mcp,
}) => {
  const { connection, project, reviewer } =
    await insertGitlabMergeRequestTasks(insert);

  const deliveredAt = clock.now;
  await gitlabApi.allowApproval();
  await mcp.call(reviewer.token, tool, approve(gitlabHeadSha));

  await gitlab.send(
    connection,
    mergeRequestApprovedPayload({ user: gitlabApiBot }),
    "delivery-1"
  );

  await clock.skip(60_000);
  await mcp.call(reviewer.token, tool, approve(gitlabHeadSha));
  await mcp.call(reviewer.token, tool, approve("b".repeat(40)));

  expect(await activities(page, project.id)).toEqual(
    [deliveredAt, clock.now].map((at) => ({
      type: "approved",
      actor: { name: "Reviewer", agentId: reviewer.agent.id },
      at: at.toISOString(),
    }))
  );
});

test.describe("an approval that GitLab refuses gives its error to the agent and records nothing", () => {
  const cases = [
    {
      name: "when the account may not approve",
      given: "forbidApproval",
      sha: gitlabHeadSha,
      error: "401 Unauthorized",
    },
    {
      name: "when the commit is not the head",
      given: "allowApproval",
      sha: gitlabApiStaleSha,
      error: "SHA does not match HEAD",
    },
  ] as const;

  for (const { name, given, sha, error } of cases) {
    test(name, async ({ insert, db, gitlabApi, mcp }) => {
      const { reviewer } = await insertGitlabMergeRequestTasks(insert);
      await gitlabApi[given]();

      await expect(
        mcp.call(reviewer.token, tool, approve(sha))
      ).rejects.toThrow(error);

      expect(await db.query.effectTable.findMany()).toEqual([]);
      expect(await db.query.resourceActivityTable.findMany()).toEqual([]);
    });
  }
});
