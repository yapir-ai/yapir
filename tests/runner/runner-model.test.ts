import { modelCompletion } from "@test/kit/remote-model-provider";
import {
  executionToken,
  insertRunningExecution,
} from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

test("an agent reads the reply that its model provider compressed in zstd", async ({
  baseURL,
  insert,
  remoteModelProvider,
}) => {
  await insertRunningExecution(insert, {
    capabilities: [],
    modelProvider: { baseUrl: remoteModelProvider.url },
  });

  const response = await fetch(
    new URL("/api/runner/model/v1/chat/completions", baseURL),
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${executionToken}`,
        "accept-encoding": "zstd",
      },
    }
  );

  expect(await response.json()).toEqual(modelCompletion);
});
