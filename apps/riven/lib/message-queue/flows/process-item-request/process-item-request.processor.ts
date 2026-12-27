import { Movie } from "@repo/util-plugin-sdk/dto/entities";
import { MediaItemIndexError } from "@repo/util-plugin-sdk/schemas/events/media-item.index.error.event";
import { MediaItemIndexErrorIncorrectState } from "@repo/util-plugin-sdk/schemas/events/media-item.index.incorrect-state.event";
import {
  MediaItemIndexRequestedMovieEvent,
  MediaItemIndexRequestedShowEvent,
} from "@repo/util-plugin-sdk/schemas/events/media-item.index.requested.event";

import { NotFoundError } from "@mikro-orm/core";
import { DelayedError, UnrecoverableError } from "bullmq";
import chalk from "chalk";
import { DateTime } from "luxon";
import assert from "node:assert";

import { flow } from "#message-queue/flows/producer.ts";
import { createPluginFlowJob } from "#message-queue/utilities/create-flow-plugin-job.ts";
import { createJobParentConfig } from "#message-queue/utilities/create-job-parent-config.ts";
import { maybeWaitForChildren } from "#message-queue/utilities/maybe-wait-for-children.ts";
import { getPluginEventSubscribers } from "#state-machines/main-runner/utilities/get-plugin-event-subscribers.ts";
import { logger } from "#utilities/logger/logger.ts";

import { processItemRequestProcessorSchema } from "./process-item-request.schema.ts";
import { clearProcessingJobs } from "./utilities/clear-processing-jobs.ts";
import { mergeIndexerResults } from "./utilities/merge-indexer-results.ts";

import type { ItemRequestService } from "#database/services/item-request/item-request.service.ts";
import type { MediaItemService } from "#database/services/media-item/media-item.service.ts";
import type { ItemRequest, Show } from "@repo/util-plugin-sdk/dto/entities";

/**
 * Marks a request no indexer found anything for as failed, unless it was made
 * for a manual scrape: that one stays paused, so it's never taken up by Riven.
 */
async function markAsUnindexed(
  itemRequest: ItemRequest,
  itemRequestService: ItemRequestService,
) {
  if (itemRequest.state !== "paused") {
    await itemRequestService.markAsFailed(itemRequest.id);
  }
}

/** Pauses an item indexed for a manual scrape, so Riven leaves it alone */
async function pauseIfRequestedPaused(
  item: Movie | Show,
  isPaused: boolean,
  mediaItemService: MediaItemService,
): Promise<Movie | Show> {
  if (!isPaused) {
    return item;
  }

  return mediaItemService.pauseIndexedItem(item.id);
}

export const processItemRequestProcessor =
  processItemRequestProcessorSchema.implementAsync(
    async (
      { job, token },
      {
        sendEvent,
        services: { mediaItemService, itemRequestService, indexerService },
        plugins,
      },
    ) => {
      try {
        // Ensure the item request exists before proceeding
        await itemRequestService.getItemRequestById(job.data.itemRequestId);
      } catch (error) {
        if (error instanceof NotFoundError) {
          throw new UnrecoverableError(
            `Item request with ID ${job.data.itemRequestId} not found`,
          );
        }

        throw error;
      }

      switch (job.data.step) {
        case "request": {
          assert.ok(token, "Token is required to create child jobs");

          const parent = createJobParentConfig(job);

          const itemRequest = await itemRequestService.getItemRequestById(
            job.data.itemRequestId,
          );

          const subscribers = getPluginEventSubscribers(
            `riven.media-item.index.requested.${itemRequest.type}`,
            plugins,
          );

          const childNodes = subscribers.map((plugin) =>
            createPluginFlowJob(
              itemRequest.type === "movie"
                ? MediaItemIndexRequestedMovieEvent
                : MediaItemIndexRequestedShowEvent,
              `Index ${itemRequest.externalIdsLabel.join(" | ")}`,
              plugin.name.description ?? "unknown",
              { item: itemRequest },
              {
                parent,
                ignoreDependencyOnFailure: true,
              },
            ),
          );

          await flow.addBulk(childNodes);

          await job.updateData({
            ...job.data,
            step: "process",
          });

          await maybeWaitForChildren(job, token);

          break;
        }
        case "process": {
          const data = await job.getChildrenValues();
          // Read before indexing, which works the request's state out again
          const itemRequest = await itemRequestService.getItemRequestById(
            job.data.itemRequestId,
          );
          // A request made for a manual scrape starts paused, and stays so
          const isPaused = itemRequest.state === "paused";

          if (Object.values(data).filter(Boolean).length === 0) {
            await markAsUnindexed(itemRequest, itemRequestService);

            // Start over next time, as going over the same results again won't change them
            await job.updateData({
              ...job.data,
              step: "request",
            });

            await job.moveToDelayed(
              DateTime.utc().plus({ days: 1 }).toMillis(),
            );

            const message = `Unable to index ${chalk.bold(itemRequest.externalIdsLabel.join(" | "))}. Retrying in 24 hours.`;

            logger.warn(message);

            throw new DelayedError(message);
          }

          const item = mergeIndexerResults(Object.values(data));

          try {
            const {
              item: updatedItem,
              isReindex,
              isAdditionalSeasonRequest = false,
            } = await indexerService.indexItem(item);

            const indexedItem = await pauseIfRequestedPaused(
              updatedItem,
              isPaused,
              mediaItemService,
            );

            const itemsToProcess = await mediaItemService.getItemsToProcess(
              indexedItem.id,
            );

            await clearProcessingJobs(itemsToProcess);

            sendEvent({
              type: "riven.media-item.index.success",
              item: indexedItem,
              meta:
                updatedItem instanceof Movie
                  ? {
                      type: "movie",
                      isReindex,
                    }
                  : {
                      type: "show",
                      isAdditionalSeasonRequest,
                      isReindex,
                    },
            });
          } catch (error) {
            if (
              error instanceof MediaItemIndexError ||
              error instanceof MediaItemIndexErrorIncorrectState
            ) {
              sendEvent(error.payload);

              throw new UnrecoverableError(
                `Failed to persist indexer data for ${item.title}: ${error.message}`,
              );
            }

            throw error;
          }
        }
      }
    },
  );
