import { useEffect, useState } from "react";

import type { RefObject } from "react";

/**
 * Whether the viewer is on something: with the mouse over it, or with the
 * keyboard on something in it.
 */
export function useIsAttended(ref: RefObject<HTMLElement | null>) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    element.addEventListener(
      "mouseenter",
      () => {
        setIsHovered(true);
      },
      { signal },
    );
    element.addEventListener(
      "mouseleave",
      () => {
        setIsHovered(false);
      },
      { signal },
    );
    element.addEventListener(
      "focusin",
      ({ target }) => {
        // A click leaves its button focused too, but moves on from it unseen
        setIsFocused(
          target instanceof Element && target.matches(":focus-visible"),
        );
      },
      { signal },
    );
    element.addEventListener(
      "focusout",
      () => {
        setIsFocused(false);
      },
      { signal },
    );

    return () => {
      controller.abort();
    };
  }, [ref]);

  return isHovered || isFocused;
}
