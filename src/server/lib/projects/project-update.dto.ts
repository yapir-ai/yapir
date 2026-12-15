import { z } from "zod";

import { ProjectInstructionsSchema, ProjectNameSchema } from "./project.dto";

export const ProjectUpdateRequest = z
  .strictObject({
    name: ProjectNameSchema,
    instructions: ProjectInstructionsSchema,
    ciRepositoryId: z
      .uuid()
      .describe(
        "The repository of the project whose CI runs the executions of its new automations, by default. Adding the first repository to the project sets it"
      ),
    jiraConnectionId: z
      .uuid()
      .nullable()
      .describe(
        "The Jira connection of the project's site: its agents reach the issues of this site only, and its automations receive the events of this site only. Null unlinks it"
      ),
  })
  .partial();

export type ProjectUpdateRequestDto = z.infer<typeof ProjectUpdateRequest>;
