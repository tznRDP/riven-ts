import { useEffect, useEffectEvent, useRef } from "react";

import { useIsReturning } from "#components/providers/page-return/page-return-provider.tsx";

import { scrollToSeason } from "../_utilities/scroll-to-open.ts";

import type { RefObject } from "react";

/** How a viewer goes somewhere on a page themselves */
const scrollEvents = ["wheel", "touchmove", "keydown"] as const;

interface UseScrollToSeasonOptions {
  /** Whether a link opened the season, rather than a click on the page. */
  isLinked: boolean;
  isLoaded: boolean;
  openEpisode: number | null;
}

/**
 * Scrolls to a season as it opens. One that a link opened is waited for, as its
 * open episode has to be there to scroll to as well. A viewer who goes back to
 * the page is where they were on it already.
 */
export function useScrollToSeason(
  season: RefObject<HTMLElement | null>,
  { isLinked, isLoaded, openEpisode }: UseScrollToSeasonOptions,
) {
  const isReturning = useIsReturning();
  /** Whether the viewer went somewhere on the page themselves while it loaded. */
  const hasLeft = useRef(false);

  const scrollToClicked = useEffectEvent(() => {
    if (season.current && !isLinked && !isReturning.current) {
      scrollToSeason(season.current);
    }
  });

  useEffect(() => {
    scrollToClicked();
  }, []);

  const scrollToLinked = useEffectEvent(() => {
    if (
      season.current &&
      isLinked &&
      !hasLeft.current &&
      !isReturning.current
    ) {
      scrollToSeason(
        season.current,
        openEpisode === null
          ? null
          : season.current.querySelector(
              `[data-episode="${openEpisode.toString()}"]`,
            ),
      );
    }

    hasLeft.current = false;
  });

  useEffect(() => {
    if (isLoaded) {
      scrollToLinked();

      return;
    }

    const listeners = new AbortController();

    for (const type of scrollEvents) {
      globalThis.addEventListener(
        type,
        () => {
          hasLeft.current = true;
        },
        { passive: true, signal: listeners.signal },
      );
    }

    return () => {
      listeners.abort();
    };
  }, [isLinked, isLoaded, openEpisode]);
}
