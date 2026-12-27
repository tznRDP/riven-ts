import { expect, it } from "vitest";

import { interleave } from "./interleave.ts";

it("takes one from each list in turn, and goes on without those that run out", () => {
  expect(
    interleave([["movie 1", "movie 2", "movie 3"], ["show 1"], []]),
  ).toStrictEqual(["movie 1", "show 1", "movie 2", "movie 3"]);
});

it("makes nothing out of nothing", () => {
  expect(interleave([])).toStrictEqual([]);
});
