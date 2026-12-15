import { toMerged } from "es-toolkit";

import { flow } from "#message-queue/flows/producer.ts";

import { createDownloadItemJob } from "./download-item.schema.ts";
import { createFindValidTorrentJob } from "./steps/find-valid-torrent/find-valid-torrent.schema.ts";
import { createRankStreamsJob } from "./steps/rank-streams/rank-streams.schema.ts";

import type { FindValidTorrentFlow } from "./steps/find-valid-torrent/find-valid-torrent.schema.ts";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import type { FlowJob } from "bullmq";
import type { PartialDeep, SetRequired } from "type-fest";

export interface EnqueueDownloadItemInput {
  item: MediaItem;
  opts: SetRequired<NonNullable<FlowJob["opts"]>, "parent">;
  /**
   * A release picked by hand, which is tried on its own instead of ranking
   * the item's releases.
   */
  manualScrape?: NonNullable<FindValidTorrentFlow["input"]["manualScrape"]>;
}

async function createRankItemStreamsJob(item: MediaItem) {
  const streams = await item.streams.loadItems();

  return createRankStreamsJob(
    `Ranking streams for ${item.fullTitle}`,
    {
      id: item.id,
      streams: Object.fromEntries(
        streams.map((stream) => [stream.infoHash, stream.parsedData.rawTitle]),
      ),
    },
    { opts: { rivenContext: { mediaItemId: item.id } } },
  );
}

export async function enqueueDownloadItem({
  item,
  opts,
  manualScrape,
}: EnqueueDownloadItemInput) {
  const rivenContext = { mediaItemId: item.id };

  const findValidTorrentNode = createFindValidTorrentJob(
    `Finding valid torrent for ${item.fullTitle}`,
    {
      id: item.id,
      itemTitle: item.fullTitle,
      failedInfoHashes: [],
      ...(manualScrape && { manualScrape }),
    },
    {
      opts: {
        continueParentOnFailure: true,
        rivenContext,
      },
      // A release picked by hand isn't ranked
      ...(!manualScrape && {
        children: [await createRankItemStreamsJob(item)],
      }),
    },
  );

  const rootNode = createDownloadItemJob(
    `Downloading ${item.fullTitle}`,
    { id: item.id, ...(manualScrape && { isManualScrape: true }) },
    {
      children: [findValidTorrentNode],
      opts: {
        ...toMerged<
          NonNullable<FlowJob["opts"]>,
          PartialDeep<NonNullable<FlowJob["opts"]>>
        >(opts, {
          continueParentOnFailure: true,
        }),
        rivenContext,
      },
    },
  );

  return flow.add(rootNode);
}
