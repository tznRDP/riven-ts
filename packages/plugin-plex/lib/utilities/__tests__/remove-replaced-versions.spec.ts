import { DateTime } from "@repo/util-plugin-sdk/helpers/dates";

import { HttpResponse, http } from "msw/http";
import { describe, expect, vi } from "vitest";

import { PlexLibrary } from "../../__tests__/plex-library.ts";
import { it as baseIt } from "../../__tests__/plex.test-context.ts";
import { PlexAPI } from "../../datasource/plex.datasource.ts";
import { removeReplacedVersions } from "../remove-replaced-versions.ts";

const folder = "/shows/Show (2020) {tvdb-1}/Season 01";
const oldPath = `${folder}/Show - s01e01.mp4`;
const newPath = `${folder}/Show - s01e01.mkv`;
const oldFile = { path: oldPath, exists: false };
const newFile = { path: newPath, exists: true };
const replacedFile = { previousPath: oldPath, path: newPath };

const versionUrl =
  "http://localhost:32400/library/metadata/:ratingKey/media/:versionId";

const it = baseIt
  .extend("plex", ({ server }) => {
    const plex = new PlexLibrary();

    server.use(...plex.handlers);

    return plex;
  })
  .extend("plexAPI", ({ dataSourceMap }) => dataSourceMap.get(PlexAPI))
  .extend(
    "removeVersions",
    ({ plexAPI }) =>
      async (
        files = [replacedFile],
        { checks = [0], rescan = Number.POSITIVE_INFINITY } = {},
      ) =>
        removeReplacedVersions(plexAPI, files, DateTime.utc().toMillis(), {
          checks,
          rescan,
        }),
  )
  .extend("logSpy", ({ logger }) => vi.spyOn(logger, "log"))
  .extend("infoSpy", ({ logger }) => vi.spyOn(logger, "info"))
  .extend("warnSpy", ({ logger }) => vi.spyOn(logger, "warn"));

it("removes the version with the replaced file from an episode, and nothing else", async ({
  infoSpy,
  plex,
  removeVersions,
}) => {
  const otherFile = { path: "/shows/Local/Show - s01e01.mkv", exists: true };

  const episode = plex.addItem("100", "episode", {
    1: [oldFile],
    2: [newFile],
    3: [otherFile],
  });
  const otherEpisode = plex.addItem("101", "episode", {
    4: [{ path: `${folder}/Show - s01e02.mp4`, exists: false }],
    5: [{ path: `${folder}/Show - s01e02.mkv`, exists: true }],
  });

  await removeVersions();

  expect(plex.removedVersions).toStrictEqual(["100/1"]);
  expect(episode.versions).toStrictEqual([
    { id: 2, files: [newFile] },
    { id: 3, files: [otherFile] },
  ]);
  expect(otherEpisode.versions).toHaveLength(2);
  expect(infoSpy).toHaveBeenCalledExactlyOnceWith(
    "Removed the old version from Plex, as Riven replaced its file: Show - s01e01.mp4",
  );
});

it("removes the version with the replaced file from a movie", async ({
  plex,
  removeVersions,
}) => {
  const path = "/movies/Movie (2020) {tmdb-1}/Movie (2020) {tmdb-1}";

  plex.addItem("100", "movie", {
    1: [{ path: `${path}.avi`, exists: false }],
    2: [{ path: `${path}.mkv`, exists: true }],
  });

  await removeVersions([{ previousPath: `${path}.avi`, path: `${path}.mkv` }]);

  expect(plex.removedVersions).toStrictEqual(["100/1"]);
});

it("removes the old version of every episode that was replaced", async ({
  plex,
  removeVersions,
}) => {
  const files = ["01", "02", "03"].map((episode) => ({
    previousPath: `${folder}/Show - s01e${episode}.mp4`,
    path: `${folder}/Show - s01e${episode}.mkv`,
  }));

  for (const [index, { previousPath, path }] of files.entries()) {
    plex.addItem(`10${index.toString()}`, "episode", {
      1: [{ path: previousPath, exists: false }],
      2: [{ path, exists: true }],
    });
  }

  await removeVersions(files);

  expect(plex.removedVersions).toStrictEqual(["100/1", "101/1", "102/1"]);
  expect(plex.listCount).toBe(1);
});

describe("what it leaves alone", () => {
  const getLog = (level: string, reason: string) => [
    level,
    `Left Plex as it is for Show - s01e01.mp4, which Riven replaced: ${reason}`,
  ];

  it.for([
    {
      name: "the old version while Plex can't open the new file, like when Riven's folder is away",
      versions: { 1: [oldFile], 2: [{ ...newFile, exists: false }] },
      logs: [getLog("info", "Plex can't open the new file")],
    },
    {
      name: "a version with more than the replaced file",
      versions: {
        1: [oldFile, { path: `${folder}/part2.mp4`, exists: false }],
        2: [newFile],
      },
      logs: [],
    },
    {
      name: "a version with another file that's gone",
      versions: {
        1: [{ path: `${folder}/Show - s01e01.avi`, exists: false }],
        2: [newFile],
      },
      logs: [],
    },
    {
      name: "an episode that doesn't have the new file",
      versions: {
        1: [oldFile],
        2: [{ path: `${folder}/Show - s01e01.avi`, exists: true }],
      },
      logs: [
        getLog("verbose", "Plex has no other version next to the new file"),
      ],
    },
    {
      name: "an episode with only the old file",
      versions: { 1: [oldFile] },
      logs: [
        getLog("verbose", "Plex has no other version next to the new file"),
      ],
    },
  ])(
    "leaves $name",
    async ({ versions, logs }, { logSpy, plex, removeVersions }) => {
      const episode = plex.addItem("100", "episode", versions);
      const versionsBefore = structuredClone(episode.versions);

      await removeVersions([replacedFile], { checks: [0, 20] });

      expect(plex.removedVersions).toStrictEqual([]);
      expect(episode.versions).toStrictEqual(versionsBefore);
      expect(logSpy.mock.calls).toStrictEqual(logs);
    },
  );

  it("leaves a version whose file Plex can still find, without waiting for it to go", async ({
    infoSpy,
    plex,
    removeVersions,
  }) => {
    const versions = { 1: [{ ...oldFile, exists: true }], 2: [newFile] };
    const episode = plex.addItem("100", "episode", versions);

    await removeVersions([replacedFile], { checks: [0, 60_000] });

    expect(plex.removedVersions).toStrictEqual([]);
    expect(plex.listCount).toBe(1);
    expect(episode.versions).toHaveLength(2);
    expect(infoSpy).toHaveBeenCalledExactlyOnceWith(
      "Left the old version in Plex, as its file is still there: Show - s01e01.mp4",
    );
  });

  it("leaves everything if Plex doesn't say whether the old file is still there", async ({
    plex,
    removeVersions,
    server,
  }) => {
    plex.addItem("100", "episode", { 1: [oldFile], 2: [newFile] });

    server.use(
      http.get("http://localhost:32400/library/metadata/:ratingKey", () =>
        HttpResponse.json({
          MediaContainer: {
            Metadata: [
              {
                ratingKey: "100",
                Media: [
                  { id: 1, Part: [{ file: `plex-library-path${oldPath}` }] },
                  {
                    id: 2,
                    Part: [
                      {
                        file: `plex-library-path${newPath}`,
                        exists: true,
                        accessible: true,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        }),
      ),
    );

    await removeVersions();

    expect(plex.removedVersions).toStrictEqual([]);
  });
});

it("understands 0 and 1 for whether a file is there", async ({
  plex,
  removeVersions,
  server,
}) => {
  plex.addItem("100", "episode", { 1: [oldFile], 2: [newFile] });

  server.use(
    http.get("http://localhost:32400/library/metadata/:ratingKey", () =>
      HttpResponse.json({
        MediaContainer: {
          Metadata: [
            {
              ratingKey: "100",
              Media: [
                {
                  id: 1,
                  Part: [
                    {
                      file: `plex-library-path${oldPath}`,
                      exists: 0,
                      accessible: 0,
                    },
                  ],
                },
                {
                  id: 2,
                  Part: [
                    {
                      file: `plex-library-path${newPath}`,
                      exists: "1",
                      accessible: "1",
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    ),
  );

  await removeVersions();

  expect(plex.removedVersions).toStrictEqual(["100/1"]);
});

describe("when it looks", () => {
  it("looks again until Plex has the new file, and stops once the old version is removed", async ({
    plex,
    removeVersions,
  }) => {
    const episode = plex.addItem("100", "episode", { 1: [oldFile] });

    setTimeout(() => {
      episode.versions.push({ id: 2, files: [newFile] });
    }, 100);

    const startedAt = performance.now();

    await removeVersions([replacedFile], { checks: [0, 50, 300, 60_000] });

    expect(performance.now() - startedAt).toBeLessThan(5000);
    expect(plex.removedVersions).toStrictEqual(["100/1"]);
    expect(plex.listCount).toBe(3);
    expect(plex.scannedFolders).toStrictEqual([]);
  });

  it("has Plex scan the folder once more if it doesn't have the new file by then", async ({
    plex,
    removeVersions,
  }) => {
    const episode = plex.addItem("100", "episode", { 1: [oldFile] });

    plex.onScan = () => {
      episode.versions.push({ id: 2, files: [newFile] });
    };

    await removeVersions([replacedFile], {
      checks: [0, 100, 200, 60_000],
      rescan: 50,
    });

    expect(plex.scannedFolders).toStrictEqual([`plex-library-path${folder}`]);
    expect(plex.removedVersions).toStrictEqual(["100/1"]);
  });

  it("only looks once for files that were replaced a while ago", async ({
    plex,
    plexAPI,
  }) => {
    plex.addItem("100", "episode", { 1: [oldFile] });

    await removeReplacedVersions(
      plexAPI,
      [replacedFile],
      DateTime.utc().minus({ hours: 1 }).toMillis(),
    );

    expect(plex.listCount).toBe(1);
    expect(plex.removedVersions).toStrictEqual([]);
  });

  it("looks again when Plex was away for a moment", async ({
    plex,
    removeVersions,
    server,
  }) => {
    plex.addItem("100", "episode", { 1: [oldFile], 2: [newFile] });

    // A request is tried three times before it fails
    let failureCount = 0;

    server.use(
      http.get("http://localhost:32400/library/sections/:key/all", () => {
        failureCount += 1;

        return failureCount <= 3
          ? HttpResponse.json(null, { status: 503 })
          : undefined;
      }),
    );

    await removeVersions([replacedFile], { checks: [0, 20] });

    expect(failureCount).toBe(4);
    expect(plex.removedVersions).toStrictEqual(["100/1"]);
  });
});

describe("when Plex doesn't remove a version", () => {
  it("carries on if the version is gone already", async ({
    infoSpy,
    plex,
    removeVersions,
    server,
    warnSpy,
  }) => {
    plex.addItem("100", "episode", { 1: [oldFile], 2: [newFile] });

    server.use(
      http.delete(versionUrl, () => new HttpResponse(null, { status: 404 })),
    );

    await removeVersions([replacedFile], { checks: [0, 60_000] });

    expect(infoSpy).toHaveBeenCalledOnce();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("says so and doesn't try the other files if Plex refuses", async ({
    plex,
    removeVersions,
    server,
    warnSpy,
  }) => {
    const otherOldPath = `${folder}/Show - s01e02.mp4`;
    const otherNewPath = `${folder}/Show - s01e02.mkv`;

    plex.addItem("100", "episode", { 1: [oldFile], 2: [newFile] });
    plex.addItem("101", "episode", {
      3: [{ path: otherOldPath, exists: false }],
      4: [{ path: otherNewPath, exists: true }],
    });

    let requestCount = 0;

    server.use(
      http.delete(versionUrl, () => {
        requestCount += 1;

        return new HttpResponse(null, { status: 400 });
      }),
    );

    await removeVersions(
      [replacedFile, { previousPath: otherOldPath, path: otherNewPath }],
      { checks: [0, 60_000] },
    );

    expect(requestCount).toBe(1);
    expect(warnSpy).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Is "Allow media deletion" on'),
    );
  });
});
