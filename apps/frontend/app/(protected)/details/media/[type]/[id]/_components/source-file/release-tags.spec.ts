import { expect, it } from "vitest";

import {
  providerName,
  releaseGroup,
  releaseName,
  releaseTags,
} from "./release-tags.ts";

it("lists a release's resolution, quality, codec, bit depth, HDR and audio", () => {
  expect(
    releaseTags({
      resolution: "2160p",
      quality: "BluRay REMUX",
      codec: "hevc",
      bitDepth: "10bit",
      hdr: ["DV", "HDR10+"],
      audio: ["TrueHD", "Atmos"],
      channels: ["7.1"],
      group: "EPSiLON",
    }),
  ).toStrictEqual([
    "2160p",
    "BluRay REMUX",
    "HEVC",
    "10-bit",
    "DV",
    "HDR10+",
    "TrueHD Atmos 7.1",
  ]);
});

it.for([
  ["h265", "HEVC"],
  ["x265", "HEVC"],
  ["h264", "AVC"],
  ["x264", "AVC"],
  ["av1", "AV1"],
  ["xvid", "XVID"],
] as const)("writes the %s codec as %s", ([codec, expected]) => {
  expect(releaseTags({ codec })).toStrictEqual([expected]);
});

it("leaves out what riven couldn't tell or doesn't have", () => {
  expect(
    releaseTags({
      resolution: "unknown",
      quality: "",
      codec: 264,
      hdr: "HDR",
      audio: [null, "AAC"],
    }),
  ).toStrictEqual(["AAC"]);
  expect(releaseTags(undefined)).toStrictEqual([]);
});

it("finds the release group", () => {
  expect(releaseGroup({ group: "FLUX" })).toBe("FLUX");
  expect(releaseGroup({ group: 1 })).toBeUndefined();
  expect(releaseGroup(undefined)).toBeUndefined();
});

it.for([
  ["torbox", "TorBox"],
  ["realdebrid", "Real-Debrid"],
  ["AllDebrid", "AllDebrid"],
  ["somedebrid", "somedebrid"],
] as const)("writes the %s provider as %s", ([provider, expected]) => {
  expect(providerName(provider)).toBe(expected);
});

it("names a release as its torrent is called", () => {
  expect(
    releaseName({
      rawTitle:
        "Ms.Marvel.S01.2160p.DSNP.WEB-DL.x265.10bit.HDR.DDP5.1.Atmos-KOGi[rartv]",
    }),
  ).toBe(
    "Ms.Marvel.S01.2160p.DSNP.WEB-DL.x265.10bit.HDR.DDP5.1.Atmos-KOGi[rartv]",
  );
  expect(releaseName({})).toBeUndefined();
  expect(releaseName(undefined)).toBeUndefined();
});
