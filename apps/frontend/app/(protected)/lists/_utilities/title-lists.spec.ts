import { expect, it } from "vitest";

import { TitleListSearchParams, toListAddress } from "./title-lists.ts";

it("keeps what's selected in a list's address, apart from what it opens with", () => {
  expect(toListAddress("popular")).toBe("/lists/popular");
  expect(toListAddress("popular", { type: "all" })).toBe("/lists/popular");
  expect(toListAddress("trending", { type: "show", time: "week" })).toBe(
    "/lists/trending?type=show&time=week",
  );
});

it("opens on everything today when the address doesn't say, or says something else", () => {
  expect(TitleListSearchParams.parse({})).toStrictEqual({
    type: "all",
    time: "day",
  });
  expect(
    TitleListSearchParams.parse({ type: "cartoon", time: ["week", "day"] }),
  ).toStrictEqual({ type: "all", time: "day" });
});
