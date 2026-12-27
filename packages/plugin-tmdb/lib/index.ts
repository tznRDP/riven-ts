import packageJson from "../package.json" with { type: "json" };
import { TmdbAPI } from "./datasource/tmdb.datasource.ts";
import { indexTMDBMediaItem } from "./hooks/index-tmdb-media-item.ts";
import { searchTmdb } from "./query-handlers/search-tmdb.ts";
import { TmdbCollectionResolver } from "./schema/tmdb-collection.resolver.ts";
import { TmdbDiscoverResolver } from "./schema/tmdb-discover.resolver.ts";
import { TmdbIndexerDataResolver } from "./schema/tmdb-indexer-data.resolver.ts";
import { TmdbIndexerEpisodeResolver } from "./schema/tmdb-indexer-episode.resolver.ts";
import { TmdbPersonResolver } from "./schema/tmdb-person.resolver.ts";
import { TmdbSearchResolver } from "./schema/tmdb-search.resolver.ts";
import { TmdbStudioResolver } from "./schema/tmdb-studio.resolver.ts";
import { TmdbResolver } from "./schema/tmdb.resolver.ts";
import { pluginConfig } from "./tmdb-plugin.config.ts";
import { TmdbSettings } from "./tmdb-settings.schema.ts";

import type { RivenPlugin } from "@repo/util-plugin-sdk";

export const plugin: RivenPlugin = {
  name: pluginConfig.name,
  version: packageJson.version,
  dataSources: [TmdbAPI],
  resolvers: [
    TmdbResolver,
    TmdbIndexerDataResolver,
    TmdbIndexerEpisodeResolver,
    TmdbCollectionResolver,
    TmdbDiscoverResolver,
    TmdbPersonResolver,
    TmdbSearchResolver,
    TmdbStudioResolver,
  ],
  hooks: {
    "riven.media-item.index.requested.movie": indexTMDBMediaItem,
  },
  queryHandlers: {
    search: searchTmdb,
  },
  settingsSchema: TmdbSettings,
  async validator() {
    return Promise.resolve(true);
  },
};
