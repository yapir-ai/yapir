import type { ConnectionSelect } from "@server/lib/db/schema";
import { githubConnection } from "@server/lib/github/github.connection";
import { gitlabConnection } from "@server/lib/gitlab/gitlab.connection";
import { jiraConnection } from "@server/lib/jira/jira.connection";
import { z } from "zod";

export const ConnectionTypeSchema = z
  .enum(["github", "gitlab", "jira"])
  .describe(
    "The connected service: at most one GitHub and one GitLab connection, and one Jira connection per site"
  );

export type ConnectionType = z.infer<typeof ConnectionTypeSchema>;

// The types with at most one connection: Jira has one per site.
export type SingleConnectionType = Exclude<ConnectionType, "jira">;

// Each type's fields: its secrets are write-only and encrypted at rest, its generated secrets are Yapir's own.
export const connectionDefinitions = {
  github: githubConnection,
  gitlab: gitlabConnection,
  jira: jiraConnection,
} satisfies Record<
  ConnectionType,
  { settings: z.ZodObject; secrets: z.ZodObject; generated?: z.ZodObject }
>;

// Each type's fields a request gives, flat.
export const connectionFields = {
  github: z.strictObject({
    ...githubConnection.settings.shape,
    ...githubConnection.secrets.shape,
  }),
  gitlab: z.strictObject({
    ...gitlabConnection.settings.shape,
    ...gitlabConnection.secrets.shape,
  }),
  jira: z.strictObject({
    ...jiraConnection.settings.shape,
    ...jiraConnection.secrets.shape,
  }),
};

export const ConnectionSchema = z.discriminatedUnion("type", [
  connectionFields.github.extend({ type: z.literal("github") }),
  connectionFields.gitlab.extend({
    ...gitlabConnection.generated.shape,
    type: z.literal("gitlab"),
  }),
  connectionFields.jira.extend({ type: z.literal("jira") }),
]);

export type ConnectionFields = z.infer<typeof ConnectionSchema>;

export type Connection = ConnectionFields & { id: string };

export type ConnectionOf<T extends ConnectionType> = Extract<
  Connection,
  { type: T }
>;

export const findConnection = <
  C extends { type: ConnectionType },
  T extends SingleConnectionType,
>(
  connections: C[],
  type: T
) =>
  connections.find(
    (connection): connection is Extract<C, { type: T }> =>
      connection.type === type
  );

export type ConnectionSettings = z.infer<
  (typeof connectionDefinitions)[ConnectionType]["settings"]
>;

// The stored row of a Connection: its settings, and its secrets apart, generated when absent.
export function toConnectionRow(connection: z.input<typeof ConnectionSchema>) {
  const definition = connectionDefinitions[connection.type];

  return {
    type: connection.type,
    settings: definition.settings.parse(connection),
    secrets: JSON.stringify({
      ...definition.secrets.parse(connection),
      ...("generated" in definition && definition.generated.parse(connection)),
    }),
  };
}

export const toConnectionFields = ({
  type,
  settings,
  secrets,
}: ConnectionSelect) =>
  ConnectionSchema.parse({ type, ...settings, ...JSON.parse(secrets) });

export const toConnection = (row: ConnectionSelect): Connection => ({
  id: row.id,
  ...toConnectionFields(row),
});

export const ConnectionResponse = z.discriminatedUnion("type", [
  githubConnection.settings.extend({
    id: z.string(),
    type: z.literal("github"),
  }),
  gitlabConnection.settings.extend({
    id: z.string(),
    type: z.literal("gitlab"),
  }),
  jiraConnection.settings.extend({ id: z.string(), type: z.literal("jira") }),
]);

// The secrets are write-only.
export const toResponseDto = ({
  id,
  type,
  settings,
}: Omit<ConnectionSelect, "secrets">) =>
  ConnectionResponse.parse({ id, type, ...settings });

export type ConnectionResponseDto = ReturnType<typeof toResponseDto>;
