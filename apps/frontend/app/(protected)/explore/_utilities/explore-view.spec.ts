import { expect, it } from "vitest";

import {
  ExploreAddress,
  toExploreAddress,
  toExploreView,
  toTabAddress,
} from "./explore-view.ts";

it.for([
  [{}, { kind: "picks", type: "all", set: 0 }],
  [
    { type: "show", set: "2" },
    { kind: "picks", type: "show", set: 2 },
  ],
  [{ type: "person" }, { kind: "people" }],
  [{ type: "studio" }, { kind: "studios" }],
  [
    { studio: "41077", type: "movie" },
    { kind: "studio", id: "41077", type: "movie" },
  ],
  [
    { pick: "hidden-gems" },
    { kind: "theme", name: "hidden-gems", type: "all" },
  ],
  [
    { query: " fox ", type: "studio", pick: "hidden-gems" },
    { kind: "search", query: "fox", type: "studio" },
  ],
] as const)("shows what %o says", ([searchParams, view]) => {
  expect(toExploreView(searchParams)).toStrictEqual(view);
});

it("shows today's picks for an address that makes no sense", () => {
  expect(
    toExploreView({
      query: ["two", "searches"],
      type: "cartoon",
      pick: "no-such-theme",
      studio: "../../etc",
      set: "-1",
    }),
  ).toStrictEqual({ kind: "picks", type: "all", set: 0 });
});

it("leaves out of an address what Explore opens with", () => {
  expect(toExploreAddress({})).toBe("/explore");
  expect(toExploreAddress({ query: "", type: "all", set: 0 })).toBe("/explore");
  expect(toExploreAddress({ pick: "hidden-gems", type: "show" })).toBe(
    "/explore?type=show&pick=hidden-gems",
  );
});

it("takes a search along to every tab", () => {
  const address = ExploreAddress.parse({ query: "sailor moon" });

  expect(toTabAddress(address, "show")).toBe(
    "/explore?query=sailor+moon&type=show",
  );
  expect(toTabAddress(address, "person")).toBe(
    "/explore?query=sailor+moon&type=person",
  );
});

it("only stays with a studio's titles on the tabs about titles", () => {
  const address = ExploreAddress.parse({ studio: "41077" });

  expect(toTabAddress(address, "movie")).toBe(
    "/explore?type=movie&studio=41077",
  );
  expect(toTabAddress(address, "person")).toBe("/explore?type=person");
});
