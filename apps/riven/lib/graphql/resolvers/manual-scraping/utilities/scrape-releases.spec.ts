import { DataSourceMap } from "@repo/util-plugin-sdk";

import { expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";

import { scrapeReleases } from "./scrape-releases.ts";

import type { ValidPluginMap } from "#types/plugins.ts";
import type { RivenPlugin } from "@repo/util-plugin-sdk";
import type { MediaItemScrapeRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.scrape-requested.event";

vi.mock(import("#message-queue/utilities/run-single-job.ts"), { spy: true });

const infoHash = "c12fe1c06bba254a9dc9f519b335aa7c1367a88a";

const it = baseIt.extend("scraperPlugins", async () => {
  const { plugin: testPlugin } = await import("@repo/plugin-test");

  // A scraper, and a plugin that can't scrape
  const scraper: RivenPlugin = {
    ...testPlugin,
    hooks: {
      "riven.media-item.scrape.requested":
        vi.fn<() => Promise<MediaItemScrapeRequestedResponse>>(),
    },
  };
  const notAScraper: RivenPlugin = {
    ...testPlugin,
    name: Symbol("@repo/plugin-not-a-scraper"),
    hooks: {},
  };

  const plugins: ValidPluginMap = new Map([
    [
      scraper.name,
      { config: scraper, dataSources: new DataSourceMap(), status: "valid" },
    ],
    [
      notAScraper.name,
      {
        config: notAScraper,
        dataSources: new DataSourceMap(),
        status: "valid",
      },
    ],
  ]);

  return plugins;
});

it("asks every scraper for the item's releases, under a job that parses what they find", async ({
  flowAddSpy,
  getFirstAddedFlowJob,
  scraperPlugins,
  scrapedMovieContext: { scrapedMovie },
}) => {
  const { runSingleJob } =
    await import("#message-queue/utilities/run-single-job.ts");
  const { parse } = await import("@repo/util-rank-torrent-name/parser");
  const parsedData = parse("Test.Movie.2020.1080p.WEB-DL-GROUP");

  flowAddSpy.mockResolvedValueOnce({ job: {} } as never);
  vi.mocked(runSingleJob).mockResolvedValueOnce({
    id: scrapedMovie.id,
    results: { [infoHash]: parsedData },
    foundCount: 4,
  });

  await expect(
    scrapeReleases(scrapedMovie, scraperPlugins),
  ).resolves.toStrictEqual({
    results: { [infoHash]: parsedData },
    foundCount: 4,
  });

  const node = getFirstAddedFlowJob();

  expect(node).toMatchObject({
    queueName: "scrape-item.parse-scrape-results",
    data: { id: scrapedMovie.id, title: scrapedMovie.fullTitle },
    children: [
      {
        name: `@repo/plugin-test - Re-scrape ${scrapedMovie.fullTitle} for a manual scrape`,
        queueName:
          "riven.media-item.scrape.requested.plugin[@repo/plugin-test]",
        data: { item: scrapedMovie.id },
        opts: { ignoreDependencyOnFailure: true },
      },
    ],
  });
  expect(node.children).toHaveLength(1);
});

it("returns nothing when the scrapers find nothing", async ({
  flowAddSpy,
  scraperPlugins,
  scrapedMovieContext: { scrapedMovie },
}) => {
  const { runSingleJob } =
    await import("#message-queue/utilities/run-single-job.ts");

  flowAddSpy.mockResolvedValueOnce({ job: {} } as never);
  vi.mocked(runSingleJob).mockResolvedValueOnce({
    id: scrapedMovie.id,
    results: {},
    foundCount: 0,
  });

  await expect(
    scrapeReleases(scrapedMovie, scraperPlugins),
  ).resolves.toStrictEqual({ results: {}, foundCount: 0 });
});
