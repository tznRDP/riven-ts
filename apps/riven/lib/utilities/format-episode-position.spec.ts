import { expect, it } from "vitest";

import { formatEpisodePosition } from "./format-episode-position.ts";

it("pads the season and episode numbers to two digits", () => {
  expect(formatEpisodePosition(2, 7)).toBe("S02E07");
});

it("keeps longer numbers whole", () => {
  expect(formatEpisodePosition(1, 185)).toBe("S01E185");
});
