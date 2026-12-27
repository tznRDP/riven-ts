import { useLayoutEffect, useRef } from "react";

import type { RefObject } from "react";

/**
 * Starts each page at its very top. All pages scroll in the same element, so a
 * new one would open as far down as the last one was scrolled: Next.js only
 * scrolls until it's in view, which leaves out the space above it.
 *
 * @param scroller What the pages scroll in
 * @param page Names the page that's open
 */
export function useStartAtTop(
  scroller: RefObject<HTMLElement | null>,
  page: string,
) {
  const lastPage = useRef(page);

  // After Next.js has scrolled, and before the page is painted
  useLayoutEffect(() => {
    if (lastPage.current === page) {
      return;
    }

    lastPage.current = page;
    scroller.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [scroller, page]);
}
