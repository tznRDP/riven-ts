import { MediaItemDownloadError } from "@repo/util-plugin-sdk/schemas/events/media-item.download.error.event";
import { MediaItemDownloadErrorIncorrectState } from "@repo/util-plugin-sdk/schemas/events/media-item.download.incorrect-state.event";

import { UnrecoverableError } from "bullmq";
import chalk from "chalk";
import { DateTime } from "luxon";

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

    if (!finalResult) {
      const error = new Error(
        "No valid torrent found after trying all downloaders",
      );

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
        sendEvent(error.payload);

        throw new UnrecoverableError(
          `Failed to persist download results for ${item.fullTitle}: ${error.message}`,
        );
      }

      throw error;
    }
  },
);
