import { MediaItemDownloadError } from "@repo/util-plugin-sdk/schemas/events/media-item.download.error.event";
import { MediaItemDownloadErrorIncorrectState } from "@repo/util-plugin-sdk/schemas/events/media-item.download.incorrect-state.event";

import { UnrecoverableError } from "bullmq";
import chalk from "chalk";
import { DateTime } from "luxon";

import { publishItemRequestChange } from "#graphql/pubsub.ts";
import { filterChildrenValues } from "#message-queue/utilities/filter-children-values.ts";

import { downloadItemProcessorSchema } from "./download-item.schema.ts";

export const downloadItemProcessor = downloadItemProcessorSchema.implementAsync(
  async (
    { job },
    {
      sendEvent,
      services: {
        mediaItemService,
        downloaderService,
        mediaEntryService,
        streamService,
      },
    },
  ) => {
    const childrenValues = filterChildrenValues(
      await job.getChildrenValues(),
      "download-item.find-valid-torrent",
    );

    const [finalResult] = Object.values(childrenValues);

    const item = await mediaItemService.getMediaItemById(job.data.id);

    if (!finalResult || "failureReason" in finalResult) {
      const error = new Error(
        "No valid torrent found after trying all downloaders",
      );

      // A release picked by hand that can't be used leaves the item as it was,
      // instead of having Riven get its episodes one by one
      if (job.data.isManualScrape) {
        const failures = Object.values(await job.getIgnoredChildrenFailures());

        throw new UnrecoverableError(
          finalResult?.failureReason ?? (failures.join("; ") || error.message),
        );
      }

      await streamService.settleReleaseReplacements(job.data.id, null);

      sendEvent({
        type: "riven.media-item.download.error",
        item,
        error,
      });

      throw new UnrecoverableError(
        `Failed to download ${chalk.bold(item.fullTitle)}: ${error.message}`,
      );
    }

    try {
      const updatedItem = await downloaderService.downloadItem(
        job.data.id,
        finalResult.result,
        finalResult.plugin,
        job.data.isManualScrape ?? false,
      );

      await streamService.settleReleaseReplacements(
        job.data.id,
        finalResult.result.infoHash,
      );

      const replacedFiles = await mediaEntryService.takeReplacedFiles(
        finalResult.result.files.map(
          ({ matchedMediaItemId }) => matchedMediaItemId,
        ),
      );

      if (replacedFiles.length > 0) {
        sendEvent({
          type: "riven.media-item.files.replaced",
          item: updatedItem,
          files: replacedFiles,
          replacedAt: DateTime.utc().toMillis(),
        });
      }

      // The item's page refreshes when its request changes, which a release
      // picked by hand for an item that was already complete doesn't do
      if (job.data.isManualScrape) {
        publishItemRequestChange(await updatedItem.itemRequest.loadOrFail());
      }

      const incompleteItems = await updatedItem.getIncompleteItems();

      if (incompleteItems.length > 0) {
        sendEvent({
          type: "riven.media-item.download.partial-success",
          item: updatedItem,
          downloader: finalResult.plugin,
        });

        return;
      }

      sendEvent({
        type: "riven.media-item.download.success",
        item: updatedItem,
        downloader: finalResult.plugin,
        durationMs: DateTime.utc()
          .diff(DateTime.fromMillis(job.timestamp))
          .as("milliseconds"),
        provider: finalResult.result.provider,
      });
    } catch (error) {
      if (
        error instanceof MediaItemDownloadError ||
        error instanceof MediaItemDownloadErrorIncorrectState
      ) {
        if (!job.data.isManualScrape) {
          sendEvent(error.payload);
        }

        throw new UnrecoverableError(
          `Failed to persist download results for ${item.fullTitle}: ${error.message}`,
        );
      }

      throw error;
    }
  },
);
