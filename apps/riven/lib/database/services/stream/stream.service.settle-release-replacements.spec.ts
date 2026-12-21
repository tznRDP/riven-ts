import { expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";
import { logger } from "#utilities/logger/logger.ts";
import { redisCache } from "#utilities/redis-cache.ts";

const it = baseIt
  .extend("spyOnLoggerInfo", () => () => vi.spyOn(logger, "info"))
  .extend("spyOnLoggerWarn", () => () => vi.spyOn(logger, "warn"));

const note = {
  path: "/movies/Test Movie (2024)/Test Movie (2024).mkv",
  release: "Test.Movie.2024.1080p.WEB-DL",
  reason: "Test.Movie.2024.1080p.WEB-DL isn't cached on torbox anymore",
  isFailureLogged: false,
};

it("logs the release Riven picked once its download is done, and forgets the replacement", async ({
  services: { streamService },
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
  spyOnLoggerInfo,
}) => {
  expect.assert(stream);

  await streamService.noteReleaseReplacement(completedMovie.id, note);

  const loggerInfo = spyOnLoggerInfo();

  await streamService.settleReleaseReplacements(
    completedMovie.id,
    stream.infoHash,
  );

  expect(loggerInfo).toHaveBeenCalledWith(
    `Replaced the release for ${note.path}: ${note.reason}. Riven picked ${stream.parsedData.rawTitle} for ${completedMovie.fullTitle}`,
  );

  await expect(
    redisCache.get(`release-replacement:${completedMovie.id}`),
  ).resolves.toBeUndefined();
});

it("finds a replacement noted on the season or show of the episode downloaded", async ({
  services: { streamService },
  completedShowContext: {
    completedShow,
    episodes: [episode],
    streams: [stream],
  },
  spyOnLoggerInfo,
}) => {
  expect.assert(episode);
  expect.assert(stream);

  const season = await episode.season.loadOrFail();

  await streamService.noteReleaseReplacement(season.id, note);
  await streamService.noteReleaseReplacement(completedShow.id, note);

  const loggerInfo = spyOnLoggerInfo();

  await streamService.settleReleaseReplacements(episode.id, stream.infoHash);

  expect(loggerInfo).toHaveBeenCalledTimes(2);
  expect(loggerInfo).toHaveBeenCalledWith(
    `Replaced the release for ${note.path}: ${note.reason}. Riven picked ${stream.parsedData.rawTitle} for ${episode.fullTitle}`,
  );
});

it("logs once that Riven found no other release yet, and still logs the one it picks later", async ({
  services: { streamService },
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
  spyOnLoggerInfo,
  spyOnLoggerWarn,
}) => {
  expect.assert(stream);

  await streamService.noteReleaseReplacement(completedMovie.id, note);

  const loggerWarn = spyOnLoggerWarn();
  const loggerInfo = spyOnLoggerInfo();

  await streamService.settleReleaseReplacements(completedMovie.id, null);
  await streamService.settleReleaseReplacements(completedMovie.id, null);

  expect(loggerWarn).toHaveBeenCalledExactlyOnceWith(
    `Couldn't replace the release for ${note.path} yet: ${note.reason}. Riven found no other release to use for ${completedMovie.fullTitle}, and keeps trying`,
  );

  await streamService.settleReleaseReplacements(
    completedMovie.id,
    stream.infoHash,
  );

  expect(loggerInfo).toHaveBeenCalledWith(
    expect.stringContaining(`Replaced the release for ${note.path}`),
  );
});

it("logs nothing for a download that wasn't replacing a release", async ({
  services: { streamService },
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
  spyOnLoggerInfo,
  spyOnLoggerWarn,
}) => {
  expect.assert(stream);

  const loggerInfo = spyOnLoggerInfo();
  const loggerWarn = spyOnLoggerWarn();

  await streamService.settleReleaseReplacements(
    completedMovie.id,
    stream.infoHash,
  );

  expect(loggerInfo).not.toHaveBeenCalled();
  expect(loggerWarn).not.toHaveBeenCalled();
});
