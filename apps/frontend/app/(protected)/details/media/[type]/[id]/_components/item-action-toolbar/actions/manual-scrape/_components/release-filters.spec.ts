import { expect, it } from "vitest";

import {
  blacklistedRelease,
  cachedRelease,
  currentRelease,
  uncachedRelease,
} from "../manual-scrape.fixtures.ts";
import { isShownByDefault, matchesSearch } from "./release-filters.ts";

it.for([
  { name: "the release in use", release: currentRelease, expected: true },
  {
    name: "a cached release the ranking accepts",
    release: cachedRelease,
    expected: true,
  },
  {
    name: "a release the ranking filters out",
    release: blacklistedRelease,
    expected: false,
  },
  { name: "an uncached release", release: uncachedRelease, expected: false },
  {
    name: "a release no downloader could say is cached",
    release: { ...cachedRelease, isCached: null },
    expected: true,
  },
  {
    name: "the release in use, even when the ranking filters it out",
    release: { ...blacklistedRelease, isCurrent: true },
    expected: true,
  },
])("shows $name by default: $expected", ({ release, expected }) => {
  expect(isShownByDefault(release)).toBe(expected);
});

it.for([
  { search: "", expected: true },
  { search: "   ", expected: true },
  { search: "sparks", expected: true },
  { search: "SPARKS", expected: true },
  { search: "1080p sparks", expected: true },
  { search: "sparks 1080p", expected: true },
  { search: "batman.begins", expected: true },
  { search: "spar", expected: true },
  { search: "AVC", expected: true },
  { search: "8d0a1f2b", expected: true },
  { search: "remux", expected: false },
  { search: "sparks 2160p", expected: false },
])(
  "matches '$search' to the SPARKS release: $expected",
  ({ search, expected }) => {
    expect(matchesSearch(cachedRelease, search)).toBe(expected);
  },
);
