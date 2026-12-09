import {
  executionToken,
  insertRunningExecution,
} from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

test("an execution lists the event types without their payload schema", async ({
  insert,
  mcp,
}) => {
  await insertRunningExecution(insert, {
    capabilities: [{ name: "yapir.configuration.read", unscoped: false }],
  });

  expect(await mcp.call(executionToken, "yapir_event_catalog_list")).toEqual([
    {
      type: "schedule.cron",
      provider: { id: "schedule", label: "Schedule" },
      resource: { id: "cron", label: "Cron" },
      label: "Scheduled occurrence",
      capabilities: [],
    },
  ]);
});
