import type { RepositorySelect } from "@server/lib/db/schema";
import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { githubConnectionRow } from "@test/kit/factories/github-connection";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { projectRepositoryRow } from "@test/kit/factories/project-repository";
import { repositoryRow } from "@test/kit/factories/repository";
import { taskRow } from "@test/kit/factories/task";
import { taskAssociationRow } from "@test/kit/factories/task-association";
import type { inserter } from "@test/kit/insert";
import {
  issuesClosedPayload,
  issuesEditedPayload,
  issuesOpenedPayload,
} from "@test/kit/payloads/github/issues";
import { expect, test } from "@test/kit/test";

async function insertProject(
  insert: ReturnType<typeof inserter>,
  triggers: { type: string; expression: string }[]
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
    triggers,
  });

  return { connection, repository, automation };
}

function deliveredFor(
  repository: RepositorySelect,
  connection: ReturnType<typeof githubConnectionRow>
) {
  const { repository: payloadRepository, installation } = issuesOpenedPayload();

  return {
    repository: {
      ...payloadRepository,
      id: Number(repository.externalId),
      full_name: repository.path,
    },
    installation: {
      ...installation!,
      id: connection.settings.installationId,
    },
  };
}

for (const closedFirst of [true, false]) {
  test(`an issue closed during an edit stays closed when the ${closedFirst ? "close" : "edit"} arrives first`, async ({
    db,
    insert,
    clock,
    github,
  }) => {
    const { connection, repository, automation } = await insertProject(
      insert,
      []
    );

    const closed = issuesClosedPayload(deliveredFor(repository, connection));
    const edited = issuesEditedPayload(deliveredFor(repository, connection));
    const externalId = `${repository.externalId}#${closed.issue.number}`;
    const task = await insert(taskRow, { automationId: automation.id });

    await insert(taskAssociationRow, {
      automationId: automation.id,
      taskId: task.id,
      externalId,
    });

    const deliveries = [
      [closed, "delivery-2"],
      [edited, "delivery-3"],
    ] as const;

    for (const [payload, delivery] of closedFirst
      ? deliveries
      : deliveries.toReversed()) {
      await github.send("issues", payload, delivery);
    }

    const [resource] = await db.query.resourceTable.findMany();

    expect(await db.query.resourceTable.findMany()).toEqual([
      {
        id: resource!.id,
        integration: "github",
        host: "github.com",
        kind: "issue",
        externalId,
        type: "issue",
        repositoryId: repository.id,
        state: "closed",
        presentation: {
          url: closed.issue.html_url,
          label: `#${closed.issue.number}`,
          title: closed.issue.title,
        },
        createdAt: clock.now,
        updatedAt: new Date(closed.issue.updated_at),
      },
    ]);
  });
}

test("an issue closed before its opened delivery stays closed", async ({
  db,
  insert,
  clock,
  github,
}) => {
  const { connection, repository } = await insertProject(insert, [
    { type: "github.issues.opened", expression: "true" },
  ]);

  const opened = issuesOpenedPayload(deliveredFor(repository, connection));
  const closed = issuesClosedPayload(deliveredFor(repository, connection));
  const externalId = `${repository.externalId}#${opened.issue.number}`;

  await github.send("issues", closed, "delivery-2");
  await github.send("issues", opened, "delivery-1");

  const [resource] = await db.query.resourceTable.findMany();

  const activities = await db.query.resourceActivityTable.findMany({
    orderBy: { eventId: "desc" },
  });

  const actor = {
    name: opened.sender.login,
    avatarUrl: `https://github.com/${opened.sender.login}.png`,
    url: `https://github.com/${opened.sender.login}`,
  };

  expect(await db.query.resourceTable.findMany()).toEqual([
    {
      id: resource!.id,
      integration: "github",
      host: "github.com",
      kind: "issue",
      externalId,
      type: "issue",
      repositoryId: repository.id,
      state: "closed",
      presentation: {
        url: closed.issue.html_url,
        label: `#${closed.issue.number}`,
        title: closed.issue.title,
      },
      createdAt: clock.now,
      updatedAt: new Date(closed.issue.updated_at),
    },
  ]);

  expect(activities).toEqual([
    {
      id: activities[0]!.id,
      resourceId: resource!.id,
      eventId: "github:github.com:delivery-2",
      type: "closed",
      authoredIntegration: null,
      authoredHost: null,
      authoredKind: null,
      authoredExternalId: null,
      actor,
      at: clock.now,
    },
    {
      id: activities[1]!.id,
      resourceId: resource!.id,
      eventId: "github:github.com:delivery-1",
      type: "opened",
      authoredIntegration: null,
      authoredHost: null,
      authoredKind: null,
      authoredExternalId: null,
      actor,
      at: clock.now,
    },
  ]);
});
