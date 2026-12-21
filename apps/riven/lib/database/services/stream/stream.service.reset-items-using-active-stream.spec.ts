import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

it("clears the media item's release without blacklisting it", async ({
  em,
  services: { streamService },
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
}) => {
  expect.assert(stream);

  const result = await streamService.resetItemsUsingActiveStream({
    mediaItem: completedMovie,
    provider: "test-provider",
    plugin: "test-plugin",
  });

  expect(result.stream.infoHash).toBe(stream.infoHash);
  expect(result.items.map(({ id }) => id)).toStrictEqual([completedMovie.id]);

  await em.refreshOrFail(completedMovie, { populate: ["activeStream"] });

  expect(completedMovie.activeStream).toBeNull();

  await expect(
    completedMovie.blacklistedStreams.loadItems({ refresh: true }),
  ).resolves.toHaveLength(0);
});

it("clears the release of every item using it through the same downloader", async ({
  em,
  services: { streamService },
  completedShowContext: { completedShow, episodes },
}) => {
  const [episode] = episodes;

  expect.assert(episode);

  const [mediaEntry] = await episode.getMediaEntries();

  expect.assert(mediaEntry);

  const { items } = await streamService.resetItemsUsingActiveStream({
    mediaItem: episode,
    provider: mediaEntry.provider,
    plugin: mediaEntry.plugin,
  });

  expect(items.map(({ id }) => id)).toContain(completedShow.id);

  await em.refreshOrFail(completedShow, { populate: ["activeStream"] });

  expect(completedShow.activeStream).toBeNull();
});
