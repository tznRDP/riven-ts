import { HttpResponse, http } from "msw/http";
import { expect } from "vitest";

import breakingBadExtendedSeriesFixture from "../__fixtures__/breaking-bad/extended-series.json" with { type: "json" };
import breakingBadOfficialOrderFixture from "../__fixtures__/breaking-bad/official-order.json" with { type: "json" };
import { postLoginHandler } from "../__generated__/handlers/postLoginHandler.ts";
import { it } from "../__tests__/tvdb.test-context.ts";
import { TvdbAPI } from "./tvdb.datasource.ts";

const seriesId = breakingBadOfficialOrderFixture.data.id.toString();

it.beforeEach(({ server }) => {
  server.use(
    postLoginHandler(),
    http.get(
      `https://api4.thetvdb.com/v4/series/${seriesId}/episodes/official/eng`,
      () => HttpResponse.json(breakingBadOfficialOrderFixture),
    ),
    http.get(`https://api4.thetvdb.com/v4/series/${seriesId}/extended`, () =>
      HttpResponse.json(breakingBadExtendedSeriesFixture),
    ),
  );
});

it("returns the seasons in order, each with its own episodes", async ({
  dataSourceMap,
}) => {
  const seasons = await dataSourceMap
    .get(TvdbAPI)
    .getAllSeasonsInOfficialOrder(seriesId);

  expect(
    seasons?.map(({ number, episodes }) => [number, episodes.length]),
  ).toStrictEqual([
    [0, 18],
    [1, 7],
    [2, 13],
    [3, 13],
    [4, 13],
    [5, 16],
  ]);
});

it("returns the seasons of a series that doesn't have any episodes yet", async ({
  dataSourceMap,
  server,
}) => {
  server.use(
    http.get(
      `https://api4.thetvdb.com/v4/series/${seriesId}/episodes/official/eng`,
      () =>
        HttpResponse.json({
          status: "success",
          data: { episodes: [] },
          links: { next: null },
        }),
    ),
  );

  const seasons = await dataSourceMap
    .get(TvdbAPI)
    .getAllSeasonsInOfficialOrder(seriesId);

  expect(seasons).toHaveLength(6);
  expect(seasons?.flatMap(({ episodes }) => episodes)).toStrictEqual([]);
});
