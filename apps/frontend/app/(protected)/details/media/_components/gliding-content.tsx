"use client";

import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "#lib/utils/prefers-reduced-motion.ts";

import { getScroller } from "../_utilities/get-scroller.ts";
import { travel } from "../_utilities/travel.ts";

import type { PropsWithChildren } from "react";

/**
 * Content that glides to its new place when what's right above it on the page
 * grows or shrinks, instead of jumping there. The page glides along when that
 * leaves it too short for how far down it's scrolled.
 */
export function GlidingContent({ children }: PropsWithChildren) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = frame.current;
    const element = content.current;
    const above = container?.previousElementSibling;

    if (!container || !element || !above) {
      return;
    }

    const scroller = getScroller(container);
    const { overflowAnchor } = scroller.style;
    let { scrollTop } = scroller;
    let size = above.getBoundingClientRect();
    let glide: Animation | undefined = undefined;

    const onScroll = () => {
      // Unless the browser scrolled up by itself, as the page became too short
      if (above.getBoundingClientRect().height === size.height) {
        ({ scrollTop } = scroller);
      }
    };

    const onResize = () => {
      const previous = size;
      const missing = scrollTop - scroller.scrollTop;

      size = above.getBoundingClientRect();
      ({ scrollTop } = scroller);

      const moved = previous.height - size.height;

      // When the window changes size everything's somewhere else anyway
      if (
        moved === 0 ||
        size.width !== previous.width ||
        prefersReducedMotion()
      ) {
        return;
      }

      // It may still be on its way to the place it had
      const { f: offset } = new DOMMatrixReadOnly(
        getComputedStyle(element).transform,
      );

      glide?.cancel();
      glide = element.animate(
        [
          { transform: `translateY(${(offset + moved).toString()}px)` },
          { transform: "none" },
        ],
        travel,
      );

      if (missing > 0) {
        const { paddingBottom } = getComputedStyle(container);

        // The page stays as long as it was, and then gets shorter just as
        // slowly. That's up to this room alone, so the content that's still on
        // its way is clipped for it not to make the page longer as well
        container.animate(
          [
            {
              overflowY: "clip",
              paddingBottom: `calc(${paddingBottom} + ${missing.toString()}px)`,
            },
            { overflowY: "clip", paddingBottom: 0 },
          ],
          travel,
        );

        scroller.scrollTop += missing;
      }
    };

    const observer = new ResizeObserver(onResize);

    // The browser would scroll by itself to undo what grows or shrinks
    scroller.style.overflowAnchor = "none";

    observer.observe(above);
    // Scrolling doesn't bubble, and that of the page itself is the document's
    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });

    return () => {
      scroller.style.overflowAnchor = overflowAnchor;

      observer.disconnect();
      document.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, []);

  return (
    <div ref={frame}>
      <div ref={content}>{children}</div>
    </div>
  );
}
