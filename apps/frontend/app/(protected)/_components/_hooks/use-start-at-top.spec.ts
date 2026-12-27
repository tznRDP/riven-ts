import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useStartAtTop } from "./use-start-at-top.ts";

/** An element that the pages scroll in, with the first page open */
const renderPages = () => {
  const scroller = document.createElement("div");
  const scrollTo = vi.fn<(options?: ScrollToOptions) => void>();

  Object.assign(scroller, { scrollTo });

  const { rerender } = renderHook(
    ({ page }) => {
      useStartAtTop({ current: scroller }, page);
    },
    { initialProps: { page: "/" } },
  );

  return {
    scrollTo,
    openPage: (page: string) => {
      rerender({ page });
    },
  };
};

it("scrolls to the top when another page opens", () => {
  const { scrollTo, openPage } = renderPages();

  openPage("/library");

  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({
    top: 0,
    behavior: "instant",
  });

  openPage("/");

  expect(scrollTo).toHaveBeenCalledTimes(2);
});

it("doesn't scroll while the same page is open", () => {
  const { scrollTo, openPage } = renderPages();

  openPage("/");

  expect(scrollTo).not.toHaveBeenCalled();
});
