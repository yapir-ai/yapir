import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { worklogCreatedPayload } from "@test/kit/payloads/jira/worklog";
import { expect, test } from "@test/kit/test";

test("a delivery that names no issue is accepted and starts no task", async ({
  db,
  insert,
  jira,
}) => {
  const connection = await insert(jiraConnectionRow);

  const response = await jira.send(
    connection,
    worklogCreatedPayload(),
    "delivery-1"
  );

  expect(response.status()).toBe(204);
  expect(await db.query.taskTable.findMany()).toEqual([]);
});
