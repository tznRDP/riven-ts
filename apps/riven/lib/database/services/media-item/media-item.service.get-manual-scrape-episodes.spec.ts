import { MediaItem } from "@repo/util-plugin-sdk/dto/entities";

import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

it("gives an episode itself", async ({
  services: { mediaItemService },
  episode,
}) => {
  const episodes = await mediaItemService.getManualScrapeEpisodes(episode.id);

  expect(episodes.map(({ id }) => id)).toStrictEqual([episode.id]);
});

it("gives a show's episodes of its requested seasons, in order, with their seasons", async ({
  em,
  services: { mediaItemService },
  indexedShowContext: { indexedShow, seasons },
}) => {
  const [unrequestedSeason, ...requestedSeasons] = seasons.toReversed();

  expect.assert(unrequestedSeason);

  await em.nativeUpdate(
    MediaItem,
    { id: unrequestedSeason.id },
    { isRequested: false },
  );

  const episodes = await mediaItemService.getManualScrapeEpisodes(
    indexedShow.id,
  );

  expect(
    episodes.map((episode) => [
      episode.season.getProperty("number"),
      episode.number,
    ]),
  ).toStrictEqual(
    requestedSeasons
      .toReversed()
      .flatMap((season) =>
        season.episodes.map((episode) => [season.number, episode.number]),
      ),
  );
});

it("refuses a movie, which has no episodes", async ({
  services: { mediaItemService },
  indexedMovieContext: { indexedMovie },
}) => {
  await expect(
    mediaItemService.getManualScrapeEpisodes(indexedMovie.id),
  ).rejects.toThrow(`${indexedMovie.fullTitle} has no episodes`);
});
