import { BaseDataSource, DataSourceHTTPError } from "@repo/util-plugin-sdk";
import { Duration } from "@repo/util-plugin-sdk/helpers/dates";
import { StatusCodes } from "@repo/util-plugin-sdk/utilities/status-codes";

import { TTLCache } from "@isaacs/ttlcache";
import { setTimeout } from "node:timers/promises";

import { AddTorrentResponse } from "../schemas/add-torrent-response.schema.ts";
import { CacheCheckResponse } from "../schemas/cache-check-response.schema.ts";
import { DeleteTorrentResponse } from "../schemas/delete-torrent-response.schema.ts";
import { GenerateLinkResponse } from "../schemas/generate-link-response.schema.ts";
import { GetTorrentResponse } from "../schemas/get-torrent-response.schema.ts";
import { ItemStatus } from "../schemas/item-status.schema.ts";
import { StoreUserResponse } from "../schemas/store-user-response.schema.ts";
import { Store } from "../schemas/store.schema.ts";
import { getStoreErrorReason } from "../utilities/get-store-error-reason.ts";

import type { StremThruSettings } from "../stremthru-settings.schema.ts";
import type { AugmentedRequest } from "@apollo/datasource-rest";
import type {
  DataSourceFetchResult,
  RequestOptions,
  ValueOrPromise,
} from "@apollo/datasource-rest/dist/RESTDataSource.js";
import type { MediaEntry } from "@repo/util-plugin-sdk/dto/entities";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";
import type { URL } from "node:url";

const storeNameHeader = "x-stremthru-store-name";
const addTorrentPath = "v0/store/torz";

/**
 * How long to wait before each new try at adding a torrent the store said it can't find.
 */
const notFoundRetryDelays = [
  Duration.fromObject({ seconds: 3 }),
  Duration.fromObject({ seconds: 7 }),
];

class StremThruTorzAPIError extends Error {
  public override name = "StremThruTorzAPIError";
}

/**
 * A torrent the store took, but has to download before its files can be used.
 */
export class TorrentNotDownloadedError extends StremThruTorzAPIError {
  public override name = "TorrentNotDownloadedError";
}

const notFoundStatusCode: number = StatusCodes.NOT_FOUND;

const isNotFoundError = (error: unknown): error is DataSourceHTTPError =>
  error instanceof DataSourceHTTPError &&
  error.response.status === notFoundStatusCode;

export class StremThruTorzAPI extends BaseDataSource<StremThruSettings> {
  public override baseURL = this.settings.stremThruUrl;

  public override serviceName = "StremThru [Torz]";

  protected override concurrency = 1; // Lower the concurrency to prevent queue build-ups, as this API aggressively rate-limits itself

  #validStores: Store[] = [];

  public get validStores() {
    return new Set(this.#validStores);
  }

  readonly #rateLimitedStores = new TTLCache<Store, true>();

  public get rateLimitedStores() {
    return new Map(
      this.#rateLimitedStores
        .keys()
        .map(
          (store) =>
            [store, this.#rateLimitedStores.getRemainingTTL(store)] as const,
        )
        .toArray(),
    );
  }

  /**
   * Stores that provide stream links directly from the torrent file,
   * rather than requiring a separate link generation step.
   */
  readonly #directLinkStores = new Set<Store>(["premiumize", "debridlink"]);

  #buildCommonHeaders(store: Store) {
    return {
      [storeNameHeader]: store,
    };
  }

  protected override willSendRequest(
    _path: string,
    requestOpts: AugmentedRequest,
  ): ValueOrPromise<void> {
    const { data: store } = Store.safeParse(
      requestOpts.headers[storeNameHeader],
    );

    if (!store) {
      throw new StremThruTorzAPIError("Store is required");
    }

    const apiKeySettingKey = `${store}ApiKey` as const;
    const apiKey = this.settings[apiKeySettingKey];

    if (!apiKey) {
      throw new StremThruTorzAPIError(`Missing API key for ${store}`);
    }

    requestOpts.headers["x-stremthru-store-authorization"] = `Bearer ${apiKey}`;
  }

  protected override cacheKeyFor(url: URL, request: RequestOptions): string {
    const baseKey = super.cacheKeyFor(url, request);
    const store = request.headers?.[storeNameHeader];

    if (!store) {
      return baseKey;
    }

    return `${baseKey}:${store}`;
  }

  /**
   * As this datasource is designed to interact with multiple stores
   * that share the same API but have different rate limits,
   * we need to track rate limits on a per-store basis.
   *
   * When a rate limit is hit, we add the store to the `rateLimitedStores` set
   * and prevent any requests to that store until the TTL expires.
   */
  protected override didEncounterRateLimit(
    request: RequestOptions,
    _response: DataSourceFetchResult<unknown>["response"],
    waitMs: number,
  ): void {
    const store = Store.parse(request.headers?.[storeNameHeader]);
    const hasExistingRateLimitForStore = this.#rateLimitedStores.has(store);

    this.#rateLimitedStores.set(store, true, { ttl: waitMs });

    if (!hasExistingRateLimitForStore) {
      const formattedWaitTime = Duration.fromMillis(waitMs).rescale().toHuman();

      this.logger.warn(
        `[${this.serviceName}] Store ${store} is being rate limited. Requests will resume after ${formattedWaitTime}.`,
      );
    }
  }

  public override async validate(): Promise<boolean> {
    this.#validStores = [];

    const configuredStores = Store.options.filter(
      (storeName) => this.settings[`${storeName}ApiKey`],
    );

    if (configuredStores.length === 0) {
      this.logger.warn("No store API keys configured for StremThru Torz.");

      return false;
    }

    const results = await Promise.all(
      configuredStores.map(async (store) => {
        try {
          const response = await this.get<unknown>("v0/store/user", {
            headers: this.#buildCommonHeaders(store),
          });

          const parsed = StoreUserResponse.safeParse(response);

          if (!parsed.success) {
            this.logger.warn(
              `StremThru Torz unexpected response for store: ${store}`,
            );

            return false;
          }

          const { data } = parsed.data;

          switch (data.subscription_status) {
            case "premium": {
              this.logger.info(
                `Valid premium subscription for store: ${store}`,
              );

              return true;
            }
            case "expired": {
              this.logger.warn(`Subscription expired for store: ${store}`);

              return false;
            }
            case "trial": {
              this.logger.info(`Trial subscription for store: ${store}`);

              return true;
            }
          }
        } catch {
          this.logger.warn(
            `StremThru Torz validation failed for store: ${store}`,
          );

          return false;
        }
      }),
    );

    this.#validStores = configuredStores.filter((_, index) => results[index]);

    if (this.#validStores.length === 0) {
      this.logger.warn("No valid stores found for StremThru Torz.");

      return false;
    }

    return true;
  }

  protected override didEncounterError(
    error: Error,
    request: RequestOptions & { method?: string },
    url: URL,
  ): void {
    const isAddingTorrent =
      request.method === "POST" && url.pathname.endsWith(`/${addTorrentPath}`);

    // `addTorrent` tries again, and says so
    if (isAddingTorrent && isNotFoundError(error)) {
      return;
    }

    super.didEncounterError(error, request, url);
  }

  async #postTorrent(infoHash: string, store: Store) {
    return this.post<unknown>(addTorrentPath, {
      headers: this.#buildCommonHeaders(store),
      body: JSON.stringify({
        link: infoHash,
      }),
    });
  }

  /**
   * Adds a torrent to the store, trying again when the store can't find it.
   *
   * StremThru looks a torrent up right after adding it. A store that doesn't list it by then
   * answers 404, for a torrent it did add, so it gets a little time before it's asked again.
   */
  async #postTorrentUntilFound(infoHash: string, store: Store) {
    for (const delay of notFoundRetryDelays) {
      try {
        return await this.#postTorrent(infoHash, store);
      } catch (error) {
        if (!isNotFoundError(error)) {
          throw error;
        }

        const reason = getStoreErrorReason(error) ?? "no reason given";

        this.logger.info(
          `[${this.serviceName}] ${store} couldn't find ${infoHash} right after adding it (404: ${reason}). Adding it again in ${delay.toHuman()}.`,
        );

        await setTimeout(delay.toMillis());
      }
    }

    return this.#postTorrent(infoHash, store);
  }

  public async addTorrent(infoHash: string, store: Store) {
    const response = await this.#postTorrentUntilFound(infoHash, store);
    const { data } = AddTorrentResponse.parse(response);

    if (!data) {
      throw new StremThruTorzAPIError(
        `No data returned from ${store} for ${infoHash}`,
      );
    }

    if (data.status !== "downloaded") {
      try {
        await this.removeTorrent(data.id, store);
      } catch (removeError) {
        this.logger.warn(
          `Failed to remove torrent ${data.id} for ${infoHash} on ${store}: ${String(removeError)}`,
        );
      }

      throw new TorrentNotDownloadedError(
        `${infoHash} was in the ${data.status} state on ${store}; the torrent will not be downloaded.`,
      );
    }

    return data;
  }

  public async getTorrent(id: string, store: Store) {
    const response = await this.get<unknown>(
      `v0/store/torz/${encodeURIComponent(id)}`,
      {
        headers: this.#buildCommonHeaders(store),
      },
    );

    const { data } = GetTorrentResponse.parse(response);

    if (!data) {
      throw new StremThruTorzAPIError(
        `No data returned from ${store} for torrent ${id}`,
      );
    }

    return data;
  }

  public async removeTorrent(id: string, store: Store) {
    const response = await this.delete<unknown>(`v0/store/torz/${id}`, {
      headers: this.#buildCommonHeaders(store),
    });

    return DeleteTorrentResponse.parse(response).data;
  }

  async #processCacheCheckChunk(chunk: string[], store: Store) {
    const response = await this.get<unknown>("v0/store/torz/check", {
      headers: this.#buildCommonHeaders(store),
      params: {
        hash: chunk.join(","),
      },
      cacheOptions: {
        ttl: 60 * 60 * 24,
      },
    });

    const {
      data: { items },
    } = CacheCheckResponse.parse(response);

    const allowedStatuses = ItemStatus.extract([
      "cached",
      "downloaded",
      "unknown",
    ]);

    const result: Record<string, DebridFile[]> = {};

    for (const item of items) {
      if (!allowedStatuses.safeParse(item.status).success) {
        continue;
      }

      result[item.hash] = item.files;
    }

    return result;
  }

  public async getCachedTorrents(infoHashes: string[], store: Store) {
    const chunkSize = 500;
    const infoHashSet = new Set(infoHashes);
    const requests: Promise<Record<string, DebridFile[]>>[] = [];

    for (let i = 0; i < infoHashSet.size; i += chunkSize) {
      const chunk = infoHashSet.values().drop(i).take(chunkSize).toArray();

      requests.push(this.#processCacheCheckChunk(chunk, store));
    }

    const results = await Promise.all(requests);

    const combined: Record<string, DebridFile[]> = {};

    for (const result of results) {
      Object.assign(combined, result);
    }

    return combined;
  }

  async #getStreamLinkFromTorrentFile(mediaEntry: MediaEntry, store: Store) {
    if (!mediaEntry.providerDownloadId) {
      throw new Error(
        `Media entry ${mediaEntry.id} does not have a provider download ID`,
      );
    }

    const { files } = await this.getTorrent(
      mediaEntry.providerDownloadId,
      store,
    );

    const file = files.find(({ name }) => name === mediaEntry.originalFilename);

    if (!file) {
      throw new Error(
        `File ${mediaEntry.originalFilename} not found in torrent ${mediaEntry.providerDownloadId} on store ${store}`,
      );
    }

    if (!file.link) {
      throw new Error(
        `File ${mediaEntry.originalFilename} in torrent ${mediaEntry.providerDownloadId} on store ${store} does not have a download link`,
      );
    }

    return file.link;
  }

  async #generateStreamLinkFromDownloadUrl(
    mediaEntry: MediaEntry,
    store: Store,
  ) {
    if (!mediaEntry.downloadUrl) {
      throw new Error(
        `Media entry ${mediaEntry.id} does not have a download URL`,
      );
    }

    const response = await this.post<unknown>("v0/store/torz/link/generate", {
      body: JSON.stringify({ link: mediaEntry.downloadUrl }),
      headers: this.#buildCommonHeaders(store),
    });

    const { data } = GenerateLinkResponse.parse(response);

    return data.link;
  }

  public async getStreamLink(mediaEntry: MediaEntry, store: Store) {
    const storeProvidesDownloadLink = this.#directLinkStores.has(store);

    return storeProvidesDownloadLink
      ? this.#getStreamLinkFromTorrentFile(mediaEntry, store)
      : this.#generateStreamLinkFromDownloadUrl(mediaEntry, store);
  }
}
