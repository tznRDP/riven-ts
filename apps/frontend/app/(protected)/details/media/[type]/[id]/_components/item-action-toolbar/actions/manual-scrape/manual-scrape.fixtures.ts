import type { ManualScrapeRelease } from "./_components/manual-scrape-release-list.tsx";

const createRelease = (
  infoHash: string,
  parsedData: Record<string, unknown>,
  details: Partial<Omit<ManualScrapeRelease, "__typename" | "stream">> = {},
): ManualScrapeRelease => ({
  __typename: "ManualScrapeRelease",
  stream: { __typename: "Stream", infoHash },
  parsedData,
  isCurrent: false,
  isBlacklisted: false,
  isCached: true,
  size: null,
  rank: null,
  filteredReason: null,
  ...details,
});

/** The one Riven uses now: cached, and the best it ranked. */
export const currentRelease = createRelease(
  "c12fe1c06bba254a9dc9f519b335aa7c1367a88a",
  {
    rawTitle:
      "Batman.Begins.2005.2160p.UHD.BluRay.REMUX.HDR.HEVC.Atmos-EPSiLON",
    resolution: "2160p",
    quality: "BluRay REMUX",
    codec: "hevc",
    bitDepth: "10bit",
    hdr: ["HDR"],
    audio: ["TrueHD Atmos"],
    channels: ["7.1"],
    group: "EPSiLON",
  },
  { isCurrent: true, size: 62_598_440_550, rank: 5170 },
);

/** Cached, and ranked below the one in use. */
export const cachedRelease = createRelease(
  "8d0a1f2b3c4d5e6f708192a3b4c5d6e7f8091a2b",
  {
    rawTitle: "Batman.Begins.2005.1080p.BluRay.x264-SPARKS",
    resolution: "1080p",
    quality: "BluRay",
    codec: "x264",
    group: "SPARKS",
  },
  { size: 10_952_166_195, rank: 2830 },
);

/** Not cached on the downloader, so it can't be picked yet. */
export const uncachedRelease = createRelease(
  "0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c",
  {
    rawTitle: "Batman.Begins.2005.720p.BluRay.x264-CiNEFiLE",
    resolution: "720p",
    quality: "BluRay",
    codec: "x264",
    group: "CiNEFiLE",
  },
  { isCached: false, rank: 1210 },
);

/** Blacklisted for the item, and filtered out by the ranking. */
export const blacklistedRelease = createRelease(
  "aa11bb22cc33dd44ee55ff6600778899aabbccdd",
  {
    rawTitle: "Batman.Begins.2005.CAM.XviD-NOGRP",
    resolution: "unknown",
    quality: "CAM",
    codec: "xvid",
  },
  {
    isBlacklisted: true,
    size: 734_003_200,
    filteredReason: "Failed fetch checks: trash_quality, resolution_unknown",
  },
);

/** A release a re-scrape found, cached and ranked. */
export const rescrapedRelease = createRelease(
  "5e6f708192a3b4c5d6e7f8091a2b8d0a1f2b3c4d",
  {
    rawTitle: "Batman.Begins.2005.1080p.WEB-DL.DDP5.1.H.264-FLUX",
    resolution: "1080p",
    quality: "WEB-DL",
    codec: "avc",
    audio: ["Dolby Digital Plus"],
    channels: ["5.1"],
    group: "FLUX",
  },
  { size: 8_589_934_592, rank: 2400 },
);

/** In the order Riven lists them: the current one, the cached ones by rank, then the rest. */
export const manualScrapeReleases = [
  currentRelease,
  cachedRelease,
  blacklistedRelease,
  uncachedRelease,
];

const friendsFile = (name: string, size: number) => ({
  __typename: "ManualScrapeFile" as const,
  path: `/Friends.S08.1080p.BluRay.x264-ROVERS/${name}`,
  name,
  size,
});

/**
 * Friends season 8 from a BluRay pack, as Riven maps it: the double episode
 * goes to episodes 22 and 23, and the extras aren't placed.
 */
export const seasonFiles = {
  __typename: "ManualScrapeFiles" as const,
  isCached: true,
  files: [
    {
      ...friendsFile(
        "Friends.S08E21.1080p.BluRay.x264-ROVERS.mkv",
        1_610_612_736,
      ),
      seasonNumber: 8,
      episodeNumbers: [21],
    },
    {
      ...friendsFile(
        "Friends.S08E22-E23.1080p.BluRay.x264-ROVERS.mkv",
        3_328_599_654,
      ),
      seasonNumber: 8,
      episodeNumbers: [22, 23],
    },
    {
      ...friendsFile(
        "Friends.S08E24.1080p.BluRay.x264-ROVERS.mkv",
        1_664_299_827,
      ),
      seasonNumber: 8,
      episodeNumbers: [24],
    },
    {
      ...friendsFile(
        "Friends.S08.Gag.Reel.1080p.BluRay.x264-ROVERS.mkv",
        524_288_000,
      ),
      seasonNumber: null,
      episodeNumbers: [],
    },
  ],
  episodes: [21, 22, 23, 24].map((number) => ({
    __typename: "ManualScrapeEpisode" as const,
    seasonNumber: 8,
    number,
    title: `Episode ${number.toString()}`,
  })),
};

/** The BluRay pack of Friends season 8 that the files above come from. */
export const seasonRelease = createRelease(
  "4b7e2c9a1d3f5e6087a9b1c2d3e4f5a6b7c8d9e0",
  {
    rawTitle: "Friends.S08.1080p.BluRay.x264-ROVERS",
    resolution: "1080p",
    quality: "BluRay",
    codec: "x264",
    group: "ROVERS",
  },
  {
    size: seasonFiles.files.reduce((total, { size }) => total + size, 0),
    rank: 3150,
  },
);
