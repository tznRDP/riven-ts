import { renderHook } from "@testing-library/react";
import {
  ReadonlyURLSearchParams,
  usePathname,
  useSearchParams,
} from "next/navigation";
import { expect, it, vi } from "vitest";

import { onRouterTransitionStart } from "#components/providers/page-return/last-navigation.ts";

import { usePageScroll } from "./use-page-scroll.ts";

import type { RouterTransitionType } from "next";

// Spied, so each test can go from page to page
vi.mock(import("next/navigation"), { spy: true });

const showAddress = (address: string) => {
  const { pathname, searchParams } = new URL(address, "https://riven.test");

  vi.mocked(usePathname).mockReturnValue(pathname);
  vi.mocked(useSearchParams).mockReturnValue(
    new ReadonlyURLSearchParams(searchParams),
  );
};

/** Opens Home, in an element that the pages scroll in */
const renderPages = () => {
  const scroller = document.createElement("div");
  const reference = { current: scroller };
  let lowest = 1000;
  let onResize: () => void = () => undefined;

  Object.assign(scroller, {
    scrollTo: ({ top = 0 }: ScrollToOptions) => {
      scroller.scrollTop = Math.min(top, lowest);
    },
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      public constructor(callback: () => void) {
        onResize = callback;
      }

      public observe() {
        onResize();
      }

      public disconnect() {
        onResize = () => undefined;
      }
    },
  );
  scroller.append(document.createElement("main"));
  showAddress("/");

  const { rerender, result } = renderHook(() => usePageScroll(reference));

  return {
    scroller,
    isReturning: result.current,
    scrollTo: (top: number) => {
      scroller.scrollTop = top;

      scroller.dispatchEvent(new Event("scroll"));
    },
    /** Changes how far down the page goes */
    resize: (height: number) => {
      lowest = height;

      onResize();
    },
    goTo: (address: string, type: RouterTransitionType = "push") => {
      onRouterTransitionStart(address, type);
      showAddress(address);
      rerender();
    },
  };
};

it("opens a page from a link at its top, also one that was open before", () => {
  const { scroller, scrollTo, goTo } = renderPages();

  scrollTo(800);
  goTo("/library");

  expect(scroller.scrollTop).toBe(0);

  scrollTo(300);
  goTo("/");

  expect(scroller.scrollTop).toBe(0);
});

it("goes back and forward to where the viewer was on a page", () => {
  const { scroller, scrollTo, goTo } = renderPages();

  scrollTo(800);
  goTo("/library");
  scrollTo(300);
  goTo("/", "traverse");

  expect(scroller.scrollTop).toBe(800);

  goTo("/library", "traverse");

  expect(scroller.scrollTop).toBe(300);
});

it("goes on to where the viewer was as a page that loads again grows", () => {
  const { scroller, scrollTo, resize, goTo } = renderPages();

  scrollTo(800);
  goTo("/library");
  resize(200);
  goTo("/", "traverse");

  expect(scroller.scrollTop).toBe(200);

  resize(1000);

  expect(scroller.scrollTop).toBe(800);

  scrollTo(500);
  resize(1200);

  expect(scroller.scrollTop).toBe(500);
});

it("leaves the page to the viewer once they do something on it", () => {
  const { scroller, isReturning, scrollTo, resize, goTo } = renderPages();

  scrollTo(800);
  goTo("/library");

  expect(isReturning.current).toBe(false);

  resize(200);
  goTo("/", "traverse");

  expect(isReturning.current).toBe(true);

  globalThis.dispatchEvent(new Event("wheel"));

  expect(isReturning.current).toBe(false);

  resize(1000);

  expect(scroller.scrollTop).toBe(200);
});

it("stays where it is when a season opens on a show's page", () => {
  const { scroller, scrollTo, goTo } = renderPages();

  goTo("/details/media/show/371028");
  scrollTo(400);
  goTo("/details/media/show/371028/seasons/1", "replace");
  goTo("/details/media/show/371028/seasons/1/episodes/7", "replace");

  expect(scroller.scrollTop).toBe(400);
});

it("takes a search for another page, but not a change on the same one", () => {
  const { scroller, scrollTo, goTo } = renderPages();

  goTo("/explore?query=fox");
  scrollTo(300);
  goTo("/explore?query=fox&type=movie", "replace");

  expect(scroller.scrollTop).toBe(300);

  goTo("/explore?query=foxes", "replace");

  expect(scroller.scrollTop).toBe(0);
});
