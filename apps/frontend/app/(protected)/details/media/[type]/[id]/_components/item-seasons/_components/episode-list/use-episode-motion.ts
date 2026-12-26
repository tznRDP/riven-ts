import { useLayoutEffect, useRef } from "react";

import { prefersReducedMotion } from "#lib/utils/prefers-reduced-motion.ts";

import { scrollToEpisode } from "../../_utilities/scroll-to-open.ts";
import { getEpisodePositions, moveEpisodes } from "./episode-motion.ts";

import type { EpisodePositions } from "./episode-motion.ts";
import type { RefObject } from "react";

/**
 * Moves everything in a list of episodes to its new place when one opens or
 * closes, and scrolls to one that opens if it doesn't fit on the screen.
 *
 * @returns A function to open or close an episode with
 */
export function useEpisodeMotion(
  list: RefObject<HTMLElement | null>,
  openEpisode: number | null,
) {
  const before = useRef<EpisodePositions>(null);
  const running = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    // Without a click there's nothing to follow: it's how the page came up
    if (!before.current) {
      return;
    }

    if (!prefersReducedMotion()) {
      running.current = moveEpisodes(before.current, running.current);
    }

    before.current = null;

    const episode =
      openEpisode === null
        ? null
        : list.current?.querySelector(
            `[data-episode="${openEpisode.toString()}"]`,
          );

    if (episode) {
      scrollToEpisode(episode);
    }
  }, [list, openEpisode]);

  return (change: () => void) => {
    if (list.current) {
      before.current = getEpisodePositions(list.current);
    }

    change();
  };
}
