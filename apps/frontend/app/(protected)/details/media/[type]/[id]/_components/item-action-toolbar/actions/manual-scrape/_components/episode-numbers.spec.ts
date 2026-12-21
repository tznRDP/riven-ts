import { expect, it } from "vitest";

import {
  formatEpisodeNumbers,
  formatEpisodePosition,
  parseEpisodeNumbers,
} from "./episode-numbers.ts";

it.for([
  ["5", [5]],
  [" E07 ", [7]],
  ["22-23", [22, 23]],
  ["22–23", [22, 23]],
  ["e22-e23", [22, 23]],
  ["1, 3", [1, 3]],
  ["3, 1-2", [1, 2, 3]],
] as const)("reads %j as episodes %j", ([text, numbers]) => {
  expect(parseEpisodeNumbers(text)).toStrictEqual(numbers);
});

it.for(["", "five", "23-22", "1-500", "1,,2", "S02E01"])(
  "doesn't read %j as episodes",
  (text) => {
    expect(parseEpisodeNumbers(text)).toBeNull();
  },
);

it.for([
  [[5], "5"],
  [[22, 23], "22-23"],
  [[1, 3], "1, 3"],
  [[3, 1, 2, 5], "1-3, 5"],
] as const)("writes episodes %j as %j", ([numbers, text]) => {
  expect(formatEpisodeNumbers([...numbers])).toBe(text);
});

it("writes an episode's place in its show", () => {
  expect(formatEpisodePosition(2, 7)).toBe("S02E07");
});
