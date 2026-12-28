import { MediaEntry } from "@repo/util-plugin-sdk/dto/entities";

import {
  CreateRequestContext,
  EnsureRequestContext,
  Transactional,
} from "@mikro-orm/decorators/legacy";

import { BaseService } from "#database/services/core/base-service.ts";
import { logger } from "#utilities/logger/logger.ts";

import { takeReplacedFiles } from "./utilities/replaced-files.ts";

import type { FindOneOrFailOptions } from "@mikro-orm/core";
import type { MediaItemDownloadRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.download-requested.event";
import type { UUID } from "node:crypto";

type DownloadedTorrent = Extract<
  MediaItemDownloadRequestedResponse,
  { success: true }
>["data"];

export class MediaEntryService extends BaseService {
  @EnsureRequestContext()
  public async getMediaEntryById<
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    id: UUID,
    options?: FindOneOrFailOptions<MediaEntry, Hint, Fields, Excludes>,
  ) {
    return this.em.getRepository(MediaEntry).findOneOrFail(id, options);
  }

  /**
   * The files a download gave movies and episodes in place of the ones Riven had for them before, if they're under
   * another name. Each is only told once.
   */
  @CreateRequestContext()
  public async takeReplacedFiles(itemIds: UUID[]) {
    try {
      return await takeReplacedFiles(this.em, itemIds);
    } catch (error) {
      // Only what media servers are told depends on it, never the download
      logger.debug(
        `Couldn't check which files were replaced: ${String(error)}`,
      );

      return [];
    }
  }

  /**
   * Points the entries from a torrent the debrid service lost at the same torrent added again.
   * Each entry keeps its own file: the one with the same name and size in the torrent added
   * again. An entry whose file isn't there is left as it was.
   *
   * @param entry Any of the entries from the lost torrent
   * @param torrent The torrent added again: its ID on the debrid service, and its files
   * @returns The entries now pointing at the torrent added again
   */
  @EnsureRequestContext()
  @Transactional()
  public async refreshDownload(
    {
      plugin,
      provider,
      providerDownloadId,
    }: Pick<MediaEntry, "plugin" | "provider" | "providerDownloadId">,
    { torrentId, files }: DownloadedTorrent,
  ) {
    // Without the lost torrent's ID there's no telling which entries came from it
    if (!providerDownloadId) {
      return [];
    }

    const entries = await this.em
      .getRepository(MediaEntry)
      .find({ plugin, provider: provider ?? null, providerDownloadId });

    return entries.filter((entry) => {
      const file = files.find(
        ({ name, size }) =>
          name === entry.originalFilename && size === entry.fileSize,
      );

      if (!file?.link) {
        return false;
      }

      entry.providerDownloadId = torrentId;
      entry.downloadUrl = file.link;

      return true;
    });
  }
}
