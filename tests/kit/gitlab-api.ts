import { once } from "node:events";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";

import { z } from "zod";

export const gitlabApiBot = {
  id: 7001,
  username: "yapir-bot",
  name: "Yapir",
  avatar_url: null,
};

export const gitlabApiStaleSha = "0".repeat(40);

const StateSchema = z.object({
  hasApproved: z.boolean(),
  canApprove: z.boolean(),
});

const initialState = { hasApproved: false, canApprove: true };

const ApproveSchema = z.object({ sha: z.string() });

export async function startGitlabApi() {
  let state = initialState;

  const approvals = () => ({
    approved_by: state.hasApproved ? [{ user: gitlabApiBot }] : [],
    user_has_approved: state.hasApproved,
  });

  function approve(body: string) {
    if (ApproveSchema.parse(JSON.parse(body)).sha === gitlabApiStaleSha) {
      return { status: 409, body: { message: "SHA does not match HEAD" } };
    }

    if (state.hasApproved || !state.canApprove) {
      return { status: 401, body: { message: "401 Unauthorized" } };
    }

    state = { ...state, hasApproved: true };

    return { status: 201, body: approvals() };
  }

  function answerTo(path: string, body: string) {
    if (path.endsWith("/approve")) {
      return approve(body);
    }

    return {
      status: 200,
      body: path.endsWith("/approvals") ? approvals() : gitlabApiBot,
    };
  }

  async function serve(request: IncomingMessage, response: ServerResponse) {
    const body = await text(request);

    if (request.url === "/state") {
      state = StateSchema.parse(JSON.parse(body));
      response.end();

      return;
    }

    const answer = answerTo(request.url!, body);

    response.statusCode = answer.status;
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify(answer.body));
  }

  const server = createServer((request, response) => {
    void serve(request, response);
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = z.object({ port: z.number() }).parse(server.address());

  return {
    url: `http://127.0.0.1:${port}`,
    close: async () => {
      server.close();
      await once(server, "close");
    },
  };
}

export function gitlabApi(url: string) {
  const setState = async (state: z.infer<typeof StateSchema>) =>
    await fetch(`${url}/state`, { method: "PUT", body: JSON.stringify(state) });

  return {
    allowApproval: async () => await setState(initialState),
    forbidApproval: async () =>
      await setState({ ...initialState, canApprove: false }),
  };
}
