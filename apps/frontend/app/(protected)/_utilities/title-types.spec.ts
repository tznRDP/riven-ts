import { expect, it } from "vitest";

import { onlyFor } from "./title-types.ts";

const both = { movie: "movies", show: "shows" };

it.for([
  ["all", both],
  ["movie", { movie: "movies" }],
  ["show", { show: "shows" }],
] as const)("keeps what %s is about", ([type, expected]) => {
  expect(onlyFor(type, both)).toStrictEqual(expected);
});

it("has nothing for shows when there's only something for movies", () => {
  expect(onlyFor("show", { movie: "movies" })).toStrictEqual({});
});
