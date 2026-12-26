import { useRef } from "react";

/** How long the pointer rests on something before a click is likely, in milliseconds */
const restingTime = 100;

/**
 * Does something as soon as a click is likely, like loading what it opens:
 * when the pointer rests on an element rather than passing over it, or when the
 * element has the keyboard's focus. Having the page scroll under the pointer
 * doesn't count, as the pointer itself doesn't move then.
 *
 * @returns The element's event handlers
 */
export function useRestingPointer(onRest: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  return {
    onFocus: onRest,
    onPointerMove() {
      timer.current ??= setTimeout(onRest, restingTime);
    },
    onPointerLeave() {
      clearTimeout(timer.current);

      timer.current = undefined;
    },
  };
}
