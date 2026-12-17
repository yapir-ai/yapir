import type { Db } from "@server/lib/db";
import type { EffectService } from "@server/lib/effects/effect.service";
import type { TriggerEventDefinition } from "@server/lib/events/event-definition";
import type { EventFilterService } from "@server/lib/events/event-filter.service";
import { providerEvents } from "@server/lib/events/provider-events";
import { gitHostEventCandidates } from "@server/lib/git/git-host-event-candidates";
import type { ResourceActivityType } from "@server/lib/resources/resource.dto";
import { z } from "zod";

import {
  gitlabActor,
  gitlabApprovalReference,
  gitlabChangesSchema,
  gitlabEvent,
  gitlabIidReference,
  gitlabMergeRequestResource,
  gitlabMergeRequestSchema,
  gitlabProjectSchema,
  gitlabProvider,
  gitlabReference,
  gitlabResourcePresentation,
  gitlabStateSchema,
  gitlabStatusActivities,
  gitlabUserSchema,
} from "./gitlab-event";

const mergeRequestSchema = z.object({
  object_kind: z.literal("merge_request"),
  user: gitlabUserSchema,
  project: gitlabProjectSchema,
  object_attributes: gitlabMergeRequestSchema.extend({
    action: z.string(),
    // The previous head, when the update pushed commits.
    oldrev: z.string().optional(),
  }),
  changes: gitlabChangesSchema,
  reviewers: z.array(gitlabUserSchema).optional(),
});

const pipelineSchema = z.object({
  object_kind: z.literal("pipeline"),
  user: gitlabUserSchema,
  project: gitlabProjectSchema,
  object_attributes: z.object({
    id: z.number(),
    iid: z.number().optional(),
    ref: z.string(),
    tag: z.boolean(),
    sha: z.string(),
    before_sha: z.string(),
    source: z.string(),
    status: z.string(),
    detailed_status: z.string(),
    url: z.string(),
    created_at: z.string(),
    finished_at: z.string().nullable(),
  }),
  merge_request: z
    .object({
      id: z.number(),
      iid: z.number(),
      title: z.string(),
      source_branch: z.string(),
      target_branch: z.string(),
      state: gitlabStateSchema,
      url: z.string(),
    })
    .nullable(),
  builds: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      stage: z.string(),
      status: z.string(),
      failure_reason: z.string().nullish(),
    })
  ),
});

const mergeRequestActivities = new Map<string, ResourceActivityType>([
  ...gitlabStatusActivities,
  ["approval", "approved"],
  ["approved", "approved"],
  ["merge", "merged"],
]);

// A Yapir agent opens and approves a merge request with its tools, and pushes through the Git proxy.
function authoredResource(
  host: string,
  project: { id: number },
  user: { id: number },
  mergeRequest: z.infer<typeof mergeRequestSchema>["object_attributes"]
) {
  if (mergeRequest.action === "open") {
    return gitlabIidReference(
      host,
      "merge_request",
      project.id,
      mergeRequest.iid
    );
  }

  if (!mergeRequest.last_commit) {
    return;
  }

  if (mergeRequest.oldrev) {
    return gitlabReference(host, "commit", mergeRequest.last_commit.id);
  }

  if (mergeRequestActivities.get(mergeRequest.action) === "approved") {
    return gitlabApprovalReference(host, {
      projectId: project.id,
      iid: mergeRequest.iid,
      sha: mergeRequest.last_commit.id,
      approverId: user.id,
    });
  }
}

export function gitlabMergeRequestEvents({
  db,
  host,
  effectService,
  eventFilterService,
}: {
  db: Db;
  host: () => string;
  effectService: EffectService;
  eventFilterService: EventFilterService;
}): TriggerEventDefinition[] {
  const metadata = {
    provider: gitlabProvider,
    gitHost: "gitlab" as const,
    capabilities: ["gitlab.merge_requests.read"],
    findCandidates: gitHostEventCandidates(db, "gitlab"),
    filter: eventFilterService,
  };

  const event = gitlabEvent(host, effectService);

  return [
    ...providerEvents({
      ...metadata,
      type: "gitlab.merge_request",
      resource: gitlabMergeRequestResource,
      actions: [
        "open",
        "close",
        "reopen",
        "update",
        "approved",
        "unapproved",
        "approval",
        "unapproval",
        "merge",
      ],
      schema: mergeRequestSchema,
      prepare: async (id, { project, user, object_attributes: mergeRequest }) =>
        await event.prepare(
          id,
          project,
          [event.resource("merge_request", project, mergeRequest)],
          authoredResource(host(), project, user, mergeRequest)
        ),
      present: (
        { project, user, object_attributes: mergeRequest },
        author
      ) => ({
        actor: gitlabActor(project, user, author),
        resource: gitlabResourcePresentation(
          "merge_request",
          mergeRequest,
          mergeRequest.url
        ),
        url: mergeRequest.url,
      }),
      activity: ({ object_attributes: { action, oldrev } }) =>
        action === "update" && oldrev
          ? "pushed"
          : mergeRequestActivities.get(action),
    }),
    ...providerEvents({
      ...metadata,
      type: "gitlab.pipeline",
      resource: { id: "pipeline", label: "Pipelines" },
      actions: [],
      schema: pipelineSchema,
      // A branch pipeline names no merge request.
      prepare: async (
        id,
        { project, object_attributes: pipeline, merge_request }
      ) =>
        await event.prepare(id, project, [
          merge_request
            ? {
                reference: gitlabIidReference(
                  host(),
                  "merge_request",
                  project.id,
                  merge_request.iid
                ),
                presentation: gitlabResourcePresentation(
                  "merge_request",
                  merge_request,
                  merge_request.url
                ),
              }
            : event.delivery(id, {
                label: pipeline.ref,
                title: pipeline.status,
                url: pipeline.url,
              }),
        ]),
      present: ({ project, user, object_attributes: pipeline }, author) => ({
        actor: gitlabActor(project, user, author),
        resource: { label: pipeline.ref, url: pipeline.url },
        detail: pipeline.status,
        url: pipeline.url,
      }),
    }),
  ];
}
