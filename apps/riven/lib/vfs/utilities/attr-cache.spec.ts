import { describe, expect, it } from "vitest";

import { attrCache, forgetAttributes, lookUpAttributes } from "./attr-cache.ts";

const cachedPaths = Object.freeze([
  "/",
  "/movies",
  "/movies/Movie (2020) {tmdb-1}",
  "/movies/Movie (2020) {tmdb-1}/Movie (2020) {tmdb-1}.mkv",
  "/movies/Other (2021) {tmdb-2}",
  "/shows",
]);

it.beforeEach(() => {
  attrCache.clear();

  for (const path of cachedPaths) {
    attrCache.set(path, { size: path.length });
  }
});

it("removes the cached attributes of every ancestor directory when an entry is deleted", () => {
  attrCache.delete("/movies/Movie (2020) {tmdb-1}/Movie (2020) {tmdb-1}.mkv");

  expect(new Set(attrCache.keys())).toStrictEqual(
    new Set(["/movies/Other (2021) {tmdb-2}", "/shows"]),
  );
});

it("keeps the other cached entries when the root directory is deleted", () => {
  attrCache.delete("/");

  expect(new Set(attrCache.keys())).toStrictEqual(
    new Set(cachedPaths.filter((path) => path !== "/")),
  );
});

it("keeps ancestor directories cached when an entry's attributes are replaced", () => {
  attrCache.set("/movies/Movie (2020) {tmdb-1}/Movie (2020) {tmdb-1}.mkv", {
    size: 1,
  });

  expect(new Set(attrCache.keys())).toStrictEqual(new Set(cachedPaths));
});

describe(forgetAttributes, () => {
  it.for([
    {
      name: "a file that's cached",
      path: "/movies/Movie (2020) {tmdb-1}/Movie (2020) {tmdb-1}.mkv",
    },
    {
      name: "a file that isn't cached",
      path: "/movies/Movie (2020) {tmdb-1}/Movie (2020) {tmdb-1}.mp4",
    },
  ])("forgets the folders of $name, and nothing else", ({ path }) => {
    forgetAttributes(path);

    expect(attrCache.has(path)).toBe(false);
    expect(attrCache.has("/movies/Movie (2020) {tmdb-1}")).toBe(false);
    expect(attrCache.has("/movies")).toBe(false);
    expect(attrCache.has("/")).toBe(false);

    expect(attrCache.has("/movies/Other (2021) {tmdb-2}")).toBe(true);
    expect(attrCache.has("/shows")).toBe(true);
  });
});

describe(lookUpAttributes, () => {
  it("caches what it finds", async () => {
    await expect(
      lookUpAttributes("/movies/New", async () => Promise.resolve({ size: 1 })),
    ).resolves.toStrictEqual({ size: 1 });

    expect(attrCache.get("/movies/New")).toStrictEqual({ size: 1 });
  });

  it("doesn't cache what it finds if something was forgotten in the meantime", async () => {
    const attributes = await lookUpAttributes("/movies/New", async () => {
      forgetAttributes("/movies/New/New.mkv");

      return Promise.resolve({ size: 1 });
    });

    expect(attributes).toStrictEqual({ size: 1 });
    expect(attrCache.has("/movies/New")).toBe(false);
  });
});
