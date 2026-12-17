import { z } from "zod";

// The Jira Cloud site, with the service account Yapir acts as.
export const jiraConnection = {
  settings: z.object({
    url: z
      .url({
        protocol: /^https$/u,
        error: "The URL must be valid and start with https://.",
      })
      .transform((url) => new URL(url).origin)
      .meta({
        title: "URL",
        description:
          "The site URL, such as https://your-site.atlassian.net. One connection per site.",
      }),
    cloudId: z.string().trim().min(1).meta({
      title: "Cloud ID",
      description: "Find it at https://<site>.atlassian.net/_edge/tenant_info.",
    }),
  }),
  secrets: z.object({
    apiToken: z.string().trim().min(1).meta({
      title: "API token",
      description: "The API token of the service account.",
    }),
    webhookSecret: z.string().trim().min(1).meta({
      title: "Webhook secret",
      description: "The webhook secret.",
    }),
  }),
};
