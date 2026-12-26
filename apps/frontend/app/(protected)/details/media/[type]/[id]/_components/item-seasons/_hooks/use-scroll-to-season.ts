import { useEffect, useEffectEvent, useRef } from "react";

import { getScroller } from "#app/(protected)/details/media/_utilities/get-scroller.ts";

import { scrollToSeason } from "../_utilities/scroll-to-open.ts";

import type { RefObject } from "react";

interface UseScrollToSeasonOptions {
  /** Whether a link opened the season, rather than a click on the page. */
  isLinked: boolean;
  isLoaded: boolean;
  openEpisode: number | null;
}

/**
 * Scrolls down to a season as it opens. One that a link opened is waited for,
 * as its open episode has to be there to scroll to as well.
 */
export function useScrollToSeason(
  season: RefObject<HTMLElement | null>,
  { isLinked, isLoaded, openEpisode }: UseScrollToSeasonOptions,
) {
  const startedAt = useRef<number>(null);

  const scrollToClicked = useEffectEvent(() => {
    if (season.current && !isLinked) {
      scrollToSeason(season.current);
    }
  });

  useEffect(() => {
    scrollToClicked();
  }, []);

  const scrollToLinked = useEffectEvent(() => {
    if (!season.current || !isLinked) {
      return;
    }

    const { scrollTop } = getScroller(season.current);

    if (!isLoaded) {
      startedAt.current = scrollTop;

      return;
    }

    // Unless the viewer has gone somewhere on the page themselves by now
    if (startedAt.current === null || startedAt.current === scrollTop) {
      scrollToSeason(
        season.current,
        openEpisode === null
          ? null
          : season.current.querySelector(
              `[data-episode="${openEpisode.toString()}"]`,
            ),
      );
    }

    startedAt.current = null;
  });

  useEffect(() => {
    scrollToLinked();
  }, [isLinked, isLoaded, openEpisode]);
}
