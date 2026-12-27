import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

import { wentBackOrForward } from "#components/providers/page-return/last-navigation.ts";

import type { ReadonlyURLSearchParams } from "next/navigation";
import type { RefObject } from "react";

/** What viewers do on a page themselves */
const viewerEvents = ["keydown", "pointerdown", "wheel"] as const;

/** The search params that open another page. Others change what's on the same one, like a filter does. */
const pageParams = ["query", "pick", "studio"] as const;

/** The page an address is of: a show's seasons and episodes have addresses of their own, but open on its page. */
const toPage = (pathname: string, searchParams: ReadonlyURLSearchParams) =>
  [
    pathname.replace(/\/seasons\/.*/u, ""),
    ...pageParams.map((name) => searchParams.get(name)),
  ].join("?");

/**
 * Scrolls to where the viewer was on a page. One that has to load again is too
 * short at first, so this goes on as it grows, unless they do something.
 *
 * @returns A function to stop it with
 */
function returnTo(
  scroller: HTMLElement,
  top: number,
  isReturning: RefObject<boolean>,
) {
  const observer = new ResizeObserver(() => {
    if (isReturning.current) {
      scroller.scrollTo({ top, behavior: "instant" });
    }

    // Browsers round it to the screen's pixels
    if (!isReturning.current || scroller.scrollTop > top - 1) {
      observer.disconnect();
    }
  });

  for (const part of scroller.children) {
    observer.observe(part);
  }

  return () => {
    observer.disconnect();
  };
}

/**
 * Starts a new page at its very top, and goes back or forward to where the
 * viewer was on a page.
 *
 * All pages scroll in the same element, which the browser and Next.js don't do
 * this for: a page would open as far down as the last one was, or right past
 * the space above it.
 *
 * @returns Whether the viewer went back or forward to the page, until they do something on it
 */
export function usePageScroll(scroller: RefObject<HTMLElement | null>) {
  const page = toPage(usePathname(), useSearchParams());
  const shownPage = useRef(page);
  const positions = useRef(new Map<string, number>());
  const isReturning = useRef(false);

  useEffect(() => {
    const element = scroller.current;

    if (!element) {
      return;
    }

    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };

    element.addEventListener(
      "scroll",
      () => {
        positions.current.set(shownPage.current, element.scrollTop);
      },
      options,
    );

    for (const type of viewerEvents) {
      globalThis.addEventListener(
        type,
        () => {
          isReturning.current = false;
        },
        { ...options, capture: true },
      );
    }

    return () => {
      listeners.abort();
    };
  }, [scroller]);

  // After Next.js has scrolled, and before the page is painted
  useLayoutEffect(() => {
    if (!scroller.current || shownPage.current === page) {
      return;
    }

    isReturning.current = wentBackOrForward();

    const top = isReturning.current ? (positions.current.get(page) ?? 0) : 0;

    shownPage.current = page;

    positions.current.set(page, top);
    scroller.current.scrollTo({ top, behavior: "instant" });

    return top > 0 ? returnTo(scroller.current, top, isReturning) : undefined;
  }, [scroller, page]);

  return isReturning;
}
