import { useEffect } from "react";

import type { RefObject } from "react";

/** Less than any keyboard, and more than what's left over from rounding */
const smallestKeyboardHeight = 100;

/**
 * Keeps a search at the bottom of the page above a phone's keyboard, with its
 * results above that.
 *
 * The keyboard lies over the page, and the browser moves all of it up to show
 * the search, which takes the first results off the screen. So while there's a
 * keyboard, the page gets the height that's left of the screen instead, as
 * `--visible-height`.
 */
export function useRoomAboveKeyboard(
  inputRef: RefObject<HTMLInputElement | null>,
) {
  useEffect(() => {
    const { visualViewport: screen } = globalThis;
    const input = inputRef.current;
    const root = document.documentElement;

    if (!screen || !input) {
      return;
    }

    const makeRoom = () => {
      const keyboardHeight = root.clientHeight - screen.height * screen.scale;

      if (
        document.activeElement !== input ||
        keyboardHeight < smallestKeyboardHeight
      ) {
        root.style.removeProperty("--visible-height");

        return;
      }

      root.style.setProperty(
        "--visible-height",
        `${(root.clientHeight - keyboardHeight).toString()}px`,
      );
      // The page doesn't have to be moved up any more
      globalThis.scrollTo(0, 0);
    };

    // Not when the search loses the focus: the keyboard goes away after that,
    // and a tap on something beside the search would miss it if the page moved
    screen.addEventListener("resize", makeRoom);
    screen.addEventListener("scroll", makeRoom);
    input.addEventListener("focus", makeRoom);

    return () => {
      screen.removeEventListener("resize", makeRoom);
      screen.removeEventListener("scroll", makeRoom);
      input.removeEventListener("focus", makeRoom);
      root.style.removeProperty("--visible-height");
    };
  }, [inputRef]);
}
