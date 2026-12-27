import { HttpResponse, http } from "msw/http";
import { expect, vi } from "vitest";

import { postLoginHandler } from "../__generated__/handlers/postLoginHandler.ts";
import { it as baseIt } from "../__tests__/tvdb.test-context.ts";
import { TvdbAPI } from "./tvdb.datasource.ts";

const it = baseIt
  .extend("requestListener", () => vi.fn<() => void>())
  .extend("api", ({ dataSourceMap, requestListener, server }) => {
    const toEpisode = (
      seasonNumber: number,
      number: number,
      finaleType: string | null,
    ) => ({
      id: seasonNumber * 100 + number,
      seriesId: 81_189,
      seasonNumber,
      number,
      finaleType,
    });

    server.use(
      postLoginHandler(),
      http.get(
        "https://api4.thetvdb.com/v4/series/81189/episodes/official/eng",
        () => {
          requestListener();

          return HttpResponse.json({
            status: "success",
            data: {
              episodes: [
                toEpisode(1, 1, null),
                toEpisode(1, 7, "season"),
                toEpisode(2, 8, "midseason"),
                toEpisode(2, 16, "series"),
              ],
            },
          });
        },
      ),
    );

    return dataSourceMap.get(TvdbAPI);
  });

it.for([
  { what: "the last one of its season", at: [1, 7], expected: "season" },
  { what: "the last one of all", at: [2, 16], expected: "series" },
  { what: "the last one before a break", at: [2, 8], expected: null },
  { what: "any other", at: [1, 1], expected: null },
  { what: "one TVDB doesn't have", at: [3, 1], expected: null },
] as const)(
  "says $expected for an episode that's $what",
  async ({ at: [seasonNumber, episodeNumber], expected }, { api }) => {
    await expect(
      api.getFinaleType("81189", seasonNumber, episodeNumber),
    ).resolves.toBe(expected);
  },
);

it("keeps the answer, but not the one about everything else", async ({
  api,
  requestListener,
}) => {
  await api.getFinaleType("81189", 1, 7);
  await api.getFinaleType("81189", 2, 16);

  expect(requestListener).toHaveBeenCalledOnce();

  await api.getAllEpisodesInOfficialOrder("81189");
  await api.getAllEpisodesInOfficialOrder("81189");

  expect(requestListener).toHaveBeenCalledTimes(3);
});
