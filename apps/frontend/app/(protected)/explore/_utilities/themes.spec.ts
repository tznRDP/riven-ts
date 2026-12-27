import { expect, it } from "vitest";

import { ThemeName, themeLists, themesInSet } from "./themes.ts";

it("has three themes in a set, and other ones in the next", () => {
  const today = themesInSet("all", 20_000);
  const next = themesInSet("all", 20_001);

  expect(today).toHaveLength(3);
  expect(new Set([...today, ...next]).size).toBe(6);
});

it("goes through every theme before it starts over", () => {
  const setCount = ThemeName.options.length / 3;
  const names = Array.from({ length: setCount }, (_, set) =>
    themesInSet("all", set),
  ).flat();

  expect(names.toSorted()).toStrictEqual([...ThemeName.options].toSorted());
  expect(themesInSet("all", setCount)).toStrictEqual(themesInSet("all", 0));
});

it.for(["movie", "show"] as const)(
  "only has themes with something in them for %ss",
  (type) => {
    for (let set = 0; set < ThemeName.options.length; set += 1) {
      for (const name of themesInSet(type, set)) {
        expect(Object.keys(themeLists(name, type, 2026))).toStrictEqual([type]);
      }
    }
  },
);

it("counts what's recent back from this year", () => {
  expect(themeLists("new-and-well-rated", "all", 2027)).toMatchObject({
    movie: { yearFrom: 2026, sort: "newest" },
    show: { yearFrom: 2026, sort: "newest" },
  });
});
