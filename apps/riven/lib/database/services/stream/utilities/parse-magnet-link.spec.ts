import { AssertionError } from "node:assert";
import { expect, it } from "vitest";

import { parseMagnetLink } from "./parse-magnet-link.ts";

const infoHash = "c12fe1c06bba254a9dc9f519b335aa7c1367a88a";

it("reads a bare info hash, in lowercase", () => {
  expect(parseMagnetLink(` ${infoHash.toUpperCase()} `)).toStrictEqual({
    infoHash,
    name: null,
  });
});

it("reads the info hash and name from a magnet link", () => {
  expect(
    parseMagnetLink(
      `magnet:?xt=urn:btih:${infoHash.toUpperCase()}&dn=Batman.Begins.2005.1080p.BluRay.x264-GROUP&tr=udp%3A%2F%2Ftracker.example.com%3A1337`,
    ),
  ).toStrictEqual({
    infoHash,
    name: "Batman.Begins.2005.1080p.BluRay.x264-GROUP",
  });
});

it("decodes a name with spaces in it", () => {
  expect(
    parseMagnetLink(
      `magnet:?xt=urn:btih:${infoHash}&dn=Batman+Begins%20(2005)`,
    ),
  ).toStrictEqual({ infoHash, name: "Batman Begins (2005)" });
});

it("turns a base32 info hash into hex", () => {
  expect(
    parseMagnetLink("magnet:?xt=urn:btih:YEX6DQDLXISUVHOJ6UM3GNNKPQJWPKEK"),
  ).toStrictEqual({ infoHash, name: null });
});

it("uses the BitTorrent info hash when a link has several exact topics", () => {
  expect(
    parseMagnetLink(
      `magnet:?xt=urn:sha1:YNCKHTQCWBTRNJIV4WNAE52SJUQCZO5C&xt=urn:btih:${infoHash}`,
    ),
  ).toMatchObject({ infoHash });
});

it("has no name when the link's name is empty", () => {
  expect(
    parseMagnetLink(`magnet:?xt=urn:btih:${infoHash}&dn=%20`),
  ).toStrictEqual({ infoHash, name: null });
});

it.for([
  "Batman Begins",
  "https://example.com/batman-begins.torrent",
  "c12fe1c06bba254a9dc9f519b335aa7c1367a8",
])(
  "throws for %j, which is neither a magnet link nor an info hash",
  (input) => {
    expect(() => parseMagnetLink(input)).toThrow(AssertionError);
  },
);

it("throws for a magnet link without a BitTorrent info hash", () => {
  expect(() => parseMagnetLink("magnet:?dn=Batman+Begins")).toThrow(
    "The magnet link doesn't have a BitTorrent info hash",
  );
});

it("throws for a magnet link with an info hash of the wrong length", () => {
  expect(() =>
    parseMagnetLink(`magnet:?xt=urn:btih:${infoHash.slice(0, 39)}`),
  ).toThrow(AssertionError);
});

it("throws for a base32 info hash with characters base32 doesn't use", () => {
  expect(() =>
    parseMagnetLink("magnet:?xt=urn:btih:YEX6DQDLXISUVHOJ6UM3GNNKPQJWPKE1"),
  ).toThrow(AssertionError);
});
