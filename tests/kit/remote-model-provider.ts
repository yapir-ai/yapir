import { once } from "node:events";
import { createServer } from "node:http";
import { zstdCompressSync } from "node:zlib";

import { z } from "zod";

export const modelCompletion = {
  id: "completion-1",
  object: "chat.completion",
  choices: [
    {
      index: 0,
      message: { role: "assistant", content: "The build is green." },
    },
  ],
};

export async function startRemoteModelProvider() {
  const server = createServer((_request, response) => {
    response.writeHead(200, {
      "content-type": "application/json",
      "content-encoding": "zstd",
    });
    response.end(zstdCompressSync(JSON.stringify(modelCompletion)));
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = z.object({ port: z.number() }).parse(server.address());

  return {
    url: `http://127.0.0.1:${port}/v1`,
    close: async () => {
      server.close();
      await once(server, "close");
    },
  };
}
