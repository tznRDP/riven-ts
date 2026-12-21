import { MediaItemStreamLinkHealthCheckRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.stream-link-health-check-requested.event";

import { UnrecoverableError } from "bullmq";
import chalk from "chalk";
import { z } from "zod";

import { getHealthCheckNextStep } from "#message-queue/flows/request-stream-link/utilities/get-health-check-next-step.ts";
import { filterChildrenFailure } from "#message-queue/utilities/filter-children-failure.ts";
import { filterChildrenValues } from "#message-queue/utilities/filter-children-values.ts";
import { logger } from "#utilities/logger/logger.ts";

import { handleExpiredLink } from "./utilities/handle-expired-link.ts";

import type { StepContext } from "#message-queue/flows/request-stream-link/request-stream-link.processor.ts";

export async function processHealthCheckResponse(context: StepContext) {
  const { job, mediaEntry, streamService } = context;
  const { success, data, error } =
    MediaItemStreamLinkHealthCheckRequestedResponse.safeParse(
      filterChildrenValues(
        await job.getChildrenValues(),
        "riven.media-item.stream-link.health-check.requested",
        mediaEntry.plugin,
        job.data.healthCheckJobId,
      ),
    );

  if (!success) {
    const failureReason = filterChildrenFailure(
      await job.getIgnoredChildrenFailures(),
      "riven.media-item.stream-link.health-check.requested",
      mediaEntry.plugin,
      job.data.healthCheckJobId,
    );

    if (failureReason) {
      throw new UnrecoverableError(
        `Health check plugin job failed for ${mediaEntry.path}: ${failureReason}`,
      );
    }

    throw new UnrecoverableError(
      `Failed to get health check response from plugin job for ${mediaEntry.path}: ${z.prettifyError(error)}`,
    );
  }

  const nextStep = getHealthCheckNextStep(
    data.state,
    job.data.healthCheckAttempts,
  );

  switch (data.state) {
    case "healthy": {
      logger.debug(
        `Stream URL for ${chalk.bold(mediaEntry.mediaItem.$.fullTitle)} is healthy with status code ${data.statusCode.toString()}`,
      );

      break;
    }
    case "expired": {
      await handleExpiredLink(context, nextStep);

      break;
    }
    case "dead": {
      break;
    }
  }

  if (nextStep !== "dead-link") {
    await job.updateData({
      ...job.data,
      step: nextStep,
    });

    return;
  }

  // A release taken down for legal reasons won't come back
  if (streamService.isFatalStatusCode(data.statusCode)) {
    await job.updateData({
      ...job.data,
      step: "blacklist-stream",
    });

    return;
  }

  // The debrid service most likely lost the torrent riven saved, rather than the release
  // being gone: add the same release again if it's still cached, or pick another. Only
  // once: if the link is still dead after that, it fails.
  if (job.data.refreshStatusCode === undefined) {
    await job.updateData({
      ...job.data,
      step: "check-release-cache",
      refreshStatusCode: data.statusCode,
    });

    return;
  }

  throw new UnrecoverableError(
    `Plugin failed to generate stream link for ${mediaEntry.path} with status code ${data.statusCode.toString()}, even after adding its release again`,
  );
}
