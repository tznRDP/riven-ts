import { describe, expect, it } from "vitest";

import { parse } from "./parse.ts";

describe(parse, () => {
  it("should throw on empty input", () => {
    expect(() => parse("")).toThrow(TypeError);
  });

  it("should parse a basic movie title", () => {
    const data = parse("The Matrix 1999 1080p BluRay x264-GROUP");

    expect(data.title).toBe("The Matrix");
    expect(data.year).toBe(1999);
    expect(data.resolution).toBe("1080p");
    expect(data.quality).toBe("BluRay");
    expect(data.type).toBe("movie");
    expect(data.rawTitle).toBe("The Matrix 1999 1080p BluRay x264-GROUP");
    expect(data.normalisedTitle).toBe("the matrix");
  });

  it("should parse a TV show with season and episode", () => {
    const data = parse("The Walking Dead S05E03 720p HDTV x264-ASAP[ettv]");

    expect(data.title).toBe("The Walking Dead");
    expect(data.seasons).toStrictEqual([5]);
    expect(data.episodes).toStrictEqual([3]);
    expect(data.resolution).toBe("720p");
    expect(data.type).toBe("show");
  });

  it("should parse HDR content", () => {
    const data = parse(
      "Movie.2023.2160p.UHD.BluRay.REMUX.HDR.DV.HEVC.DTS-HD.MA.5.1-GROUP",
    );

    // `ptt-viren` may return "4k" or "2160p" for UHD content
    expect(["2160p", "4k"]).toContain(data.resolution);
    expect(data.hdr?.length).toBeGreaterThan(0);
  });

  it.each([
    [
      "Spider-Man.Brand.New.Day.2026.UHD.BluRay.2160p.TrueHD.Atmos.7.1.DV.HDR10P.HEVC.HYBRID.REMUX-FraMeSToR.mkv",
      ["DV", "HDR10+"],
    ],
    ["Movie.2026.2160p.BluRay.REMUX.HDR10P.HEVC-GROUP", ["HDR10+"]],
    ["Movie.2026.2160p.WEB-DL.DV.HDR10.Plus.HEVC-GROUP", ["DV", "HDR10+"]],
    ["Movie 2026 2160p WEB-DL HDR10 Plus HEVC-GROUP", ["HDR10+"]],
    ["Movie.2026.2160p.WEB-DL.DV.HDR10+.HEVC-GROUP", ["DV", "HDR10+"]],
    ["Movie.2026.2160p.WEB-DL.HDR10.HEVC-GROUP", ["HDR"]],
  ])("should read HDR10+ in %s", (title, hdr) => {
    expect(parse(title).hdr).toStrictEqual(hdr);
  });

  it.each([
    ["VHS.85.2023.1080p.WEB.H264-GROUP", "VHS 85"],
    ["V.H.S.94.2021.1080p.WEB.H264-GROUP", "V H S 94"],
    ["Apollo 13 1995 1080p BluRay x264-GROUP", "Apollo 13"],
    ["Summer.of.84.(2018).1080p.BluRay.x264-GROUP", "Summer of 84"],
    ["Paradise.013.2021.1080p.WEB.H264-GROUP", "Paradise 013"],
    ["[ www.site.com ] Level.16.2018.1080p.WEB.H264-GROUP", "Level 16"],
  ])(
    "should keep the number a movie's title ends in: %s",
    (rawTitle, title) => {
      expect(parse(rawTitle)).toMatchObject({
        title,
        seasons: [],
        episodes: [],
        type: "movie",
      });
    },
  );

  it.each([
    "Show.E85.2023.1080p.WEB.H264-GROUP",
    "[Group] Show - 85 (2023) [1080p]",
    "Show.2023.85.1080p.WEB.H264-GROUP",
    "Show.85.1080p.WEB.H264-GROUP",
  ])("should still read an episode's number: %s", (rawTitle) => {
    expect(parse(rawTitle)).toMatchObject({
      title: "Show",
      episodes: [85],
      type: "show",
    });
  });

  it("should still read an episode that's only a number for anime known for it", () => {
    expect(parse("One.Piece.85.2023.1080p.WEB.H264-GROUP")).toMatchObject({
      title: "One Piece",
      episodes: [85],
    });
  });

  it("should detect WEB-DL quality", () => {
    const data = parse("Movie.2024.1080p.WEB-DL.DD5.1.H264-GROUP");

    expect(data.quality).toBe("WEB-DL");
  });

  it("should parse audio formats", () => {
    const data = parse("Movie.2024.1080p.BluRay.DTS-HD.MA.5.1-GROUP");

    // DTS-HD MA is parsed as DTS Lossless by ptt-viren
    expect(data.audio?.length).toBeGreaterThan(0);
  });

  it("should set default resolution to unknown", () => {
    const data = parse("Movie 2024-GROUP");

    expect(data.resolution).toBe("unknown");
  });

  it("should detect REMUX", () => {
    const data = parse("Movie.2023.1080p.BluRay.REMUX.AVC.DTS-HD.MA.5.1-GROUP");

    expect(data.remux).toBe(true);
  });

  it("should handle dubbed content", () => {
    const data = parse("Movie.2024.DUBBED.720p.WEB-DL-GROUP");

    expect(data.dubbed).toBe(true);
  });

  it("should detect proper/repack", () => {
    const data = parse("Movie.2024.720p.BluRay.PROPER-GROUP");

    expect(data.proper).toBe(true);
  });

  it("should handle converted content", () => {
    const data = parse("Movie.2024.CONVERT.720p.WEB-DL-GROUP");

    expect(data.converted).toBe(true);
  });
});
