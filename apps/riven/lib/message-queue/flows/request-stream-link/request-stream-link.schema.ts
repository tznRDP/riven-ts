import { MediaItemDownloadRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.download-requested.event";
import { MediaItemDownloadCacheCheckRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.download.cache-check-requested.event";
import { MediaItemStreamLinkHealthCheckRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.stream-link-health-check-requested.event";
import { MediaItemStreamLinkRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.stream-link-requested.event";
import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import z from "zod";

import { createFlowJobBuilder } from "#message-queue/utilities/create-flow-job-builder.ts";
import { createFlowSchema } from "#message-queue/utilities/create-flow-schema.ts";

const StreamLinkRequestedSuccessResponse =
  MediaItemStreamLinkRequestedResponse.options[0].shape.data;

export const RequestStreamLinkFlow = createFlowSchema("request-stream-link", {
  children: z.union([
    MediaItemStreamLinkRequestedResponse,
    MediaItemStreamLinkHealthCheckRequestedResponse,
    MediaItemDownloadRequestedResponse,
    MediaItemDownloadCacheCheckRequestedResponse,
  ]),
  input: z.object({
    mediaEntryId: UUID,
    step: z
      .enum([
        "request-stream-link",
        "process-stream-link-response",
        "check-release-cache",
        "process-release-cache-response",
        "refresh-download",
        "process-refresh-download-response",
        "check-link-health",
        "process-health-check-response",
        "save-healthy-link",
        "blacklist-stream",
        "replace-release",
        "complete",
      ])
      .default("request-stream-link"),
    linkData: StreamLinkRequestedSuccessResponse.optional(),
    healthCheckJobId: z.string().optional(),
    healthCheckAttempts: z.int().nonnegative().default(0),
    streamLinkRequestedJobId: z.string().optional(),
    /**
     * The status code the stream link failed with, when that led to checking whether its
     * release is still cached, to add it to the debrid service again or pick another.
     */
    refreshStatusCode: z.int().positive().optional(),
    releaseCacheCheckJobId: z.string().optional(),
    refreshDownloadJobId: z.string().optional(),
  }),
  output: z.url(),
});

export type RequestStreamLinkFlow = z.infer<typeof RequestStreamLinkFlow>;

export const requestStreamLinkProcessorSchema =
  RequestStreamLinkFlow.shape.processor;

export const createRequestStreamLinkJob = createFlowJobBuilder(
  RequestStreamLinkFlow,
);
