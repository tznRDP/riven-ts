import { expect, it } from "vitest";

import { summarisePack } from "./summarise-pack.ts";

const gibibyte = 1024 ** 3;

const pack = {
  __typename: "Stream",
  infoHash: "pack-hash",
  parsedData: {
    rawTitle: "Arcane.S01.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
    resolution: "1080p",
    quality: "WEB-DL",
    codec: "avc",
    audio: ["Dolby Digital Plus", "Atmos"],
    channels: ["5.1"],
    group: "FLUX",
  },
} as const;

/** An episode with one file of `gib` GiB, from the stream with `infoHash` */
const episode = (number: number, infoHash: string, gib: number) => ({
  __typename: "Episode" as const,
  id: `episode-${number.toString()}`,
  activeStream: { __typename: "Stream" as const, infoHash, parsedData: {} },
  mediaEntries: [
    {
      __typename: "MediaEntry" as const,
      id: `file-${number.toString()}`,
      fileSize: { __typename: "FileSize" as const, size: gib * gibibyte },
      provider: "torbox",
    },
  ],
});

it("adds up the files the episodes got from the pack", () => {
  expect(
    summarisePack({
      activeStream: pack,
      episodes: [
        episode(1, "pack-hash", 2.1),
        episode(2, "pack-hash", 2.04),
        // Grabbed on its own since, so not part of the pack
        episode(3, "another-hash", 5),
      ],
    }),
  ).toStrictEqual({
    name: "Arcane.S01.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
    size: 4.1,
    fileCount: 2,
    provider: "torbox",
    tags: ["1080p", "WEB-DL", "AVC", "Dolby Digital Plus Atmos 5.1"],
    group: "FLUX",
  });
});

it("has no pack when riven didn't grab the item in one release", () => {
  expect(
    summarisePack({
      activeStream: null,
      episodes: [episode(1, "another-hash", 2)],
    }),
  ).toBeNull();
});

it("has no pack when none of the episodes got a file from it", () => {
  expect(
    summarisePack({
      activeStream: pack,
      episodes: [episode(1, "another-hash", 2)],
    }),
  ).toBeNull();
});

it("goes by the info hash when the release has no name", () => {
  expect(
    summarisePack({
      activeStream: { ...pack, parsedData: {} },
      episodes: [episode(1, "pack-hash", 2)],
    }),
  ).toMatchObject({ name: "pack-hash", tags: [], group: undefined });
});
