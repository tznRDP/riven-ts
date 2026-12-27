import { useRef, useState } from "react";

import { prefersReducedMotion } from "#lib/utils/prefers-reduced-motion.ts";

import { fetchSurprises } from "../_actions/fetch-surprises.ts";

import type { TitleType } from "../../_utilities/title-types.ts";

type Surprise = Awaited<ReturnType<typeof fetchSurprises>>[number];

/** How long each poster shows on the way to a surprise: a little longer every time. */
const stepDurationMs = (step: number) => 55 + step ** 2 * 1.6;

const wait = async (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Random titles, one at a time. On the way to one it goes through the posters
 * of the others, slower and slower, unless the viewer prefers reduced motion.
 */
export function useSurprises(type: TitleType) {
  const [titles, setTitles] = useState<Surprise[]>([]);
  const [index, setIndex] = useState(-1);
  const [status, setStatus] = useState<
    "loading" | "rolling" | "landed" | "failed"
  >("loading");
  const latestTurnRef = useRef(0);

  const surprise = async () => {
    latestTurnRef.current += 1;

    const turn = latestTurnRef.current;
    const isStopped = () => latestTurnRef.current !== turn;
    let batch = titles;
    let target = index + 1;

    // The first time, or when each of them had its turn
    if (target >= batch.length) {
      setStatus("loading");

      batch = await fetchSurprises(type).catch(() => []);
      target = 0;

      if (isStopped()) {
        return;
      }

      setTitles(batch);

      if (batch.length === 0) {
        setIndex(-1);
        setStatus("failed");

        return;
      }
    }

    if (!prefersReducedMotion()) {
      setStatus("rolling");

      // Once around, from the one after it to the surprise itself
      for (let step = 1; step <= batch.length; step += 1) {
        await wait(stepDurationMs(step));

        if (isStopped()) {
          return;
        }

        setIndex((target + step) % batch.length);
      }
    }

    setIndex(target);
    setStatus("landed");
  };

  /** Stops where it is, for when it's no longer looked at. */
  const stop = () => {
    latestTurnRef.current += 1;
  };

  return { titles, index, status, surprise, stop };
}
