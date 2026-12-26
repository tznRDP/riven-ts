import { useEffect, useRef, useState } from "react";

import { prefersReducedMotion } from "#lib/utils/prefers-reduced-motion.ts";

import type { OpenPart } from "../_utilities/show-address.ts";
import type { RefObject } from "react";

/**
 * Holds on to a season that closes until it has faded out, for the next one to
 * take its place only then.
 *
 * @param open What's open now
 * @param element The season on the page
 * @returns What to show, which is what's open unless a season is fading out
 */
export function useFadeOut<Open extends OpenPart>(
  open: Open,
  element: RefObject<HTMLElement | null>,
) {
  const [shown, setShown] = useState(open);
  const fade = useRef<Animation>(undefined);

  // An episode opens in the season that's shown already
  if (shown !== open && shown.season === open.season) {
    setShown(open);
  }

  useEffect(() => {
    // It may be on its way out already, for a season that isn't wanted anymore
    const opacity = element.current
      ? getComputedStyle(element.current).opacity
      : "1";

    fade.current?.cancel();

    if (shown.season === open.season) {
      return;
    }

    let isWanted = true;

    fade.current = prefersReducedMotion()
      ? undefined
      : element.current?.animate([{ opacity }, { opacity: 0 }], {
          duration: 120,
          easing: "ease-in",
          fill: "forwards",
        });

    void Promise.resolve(fade.current?.finished).then(
      () => {
        if (isWanted) {
          setShown(open);
        }
      },
      () => {
        // It was cancelled for the next one, above
      },
    );

    return () => {
      isWanted = false;
    };
  }, [element, open, shown]);

  return shown;
}
