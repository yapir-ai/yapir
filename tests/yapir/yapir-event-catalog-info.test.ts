import {
  executionToken,
  insertRunningExecution,
} from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

test("an execution reads the payload schema of an event type", async ({
  insert,
  mcp,
}) => {
  await insertRunningExecution(insert, {
    capabilities: [{ name: "yapir.configuration.read", unscoped: false }],
  });

  expect(
    await mcp.call(executionToken, "yapir_event_catalog_info", {
      type: "schedule.cron",
    })
  ).toEqual({
    type: "schedule.cron",
    provider: { id: "schedule", label: "Schedule" },
    resource: { id: "cron", label: "Cron" },
    label: "Scheduled occurrence",
    capabilities: [],
    schema: expect.objectContaining({ type: "object" }),
  });
});

test("an execution cannot read an event type outside the catalog", async ({
  insert,
  mcp,
}) => {
  await insertRunningExecution(insert, {
    capabilities: [{ name: "yapir.configuration.read", unscoped: false }],
  });

  await expect(
    mcp.call(executionToken, "yapir_event_catalog_info", {
      type: "github.star",
    })
  ).rejects.toThrow("This event type is not registered");
});
