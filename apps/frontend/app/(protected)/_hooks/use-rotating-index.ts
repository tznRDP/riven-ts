import { useEffect, useState } from "react";

import { prefersReducedMotion } from "#lib/utils/prefers-reduced-motion.ts";

/** How long each image shows before the next one fades in */
export const imageDurationMs = 8000;

/**
 * Loads an image, so it fades in whole rather than drawing in as it arrives.
 * One that fails to load is shown anyway, as it would be on its own.
 */
const preload = (url: string) => {
  const image = new globalThis.Image();

  image.src = url;

  return image.decode().catch(() => undefined);
};

/**
 * Which of the images to show, moving on to the next one every few seconds
 * once it has loaded, and back to the first after the last. Viewers who prefer
 * reduced motion stay on the first.
 *
 * @param urls The images, in the order to show them
 * @param isHeld Stays on the image it's on while this is true, and starts its few seconds over after it
 */
export function useRotatingIndex(urls: readonly string[], isHeld = false) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const next = (index + 1) % urls.length;
    const nextUrl = urls[next];

    if (
      isHeld ||
      next === index ||
      nextUrl === undefined ||
      prefersReducedMotion()
    ) {
      return;
    }

    let isLoaded = false;
    let isDue = false;
    let isCancelled = false;

    const showNext = () => {
      if (isLoaded && isDue && !isCancelled) {
        setIndex(next);
      }
    };

    void preload(nextUrl).then(() => {
      isLoaded = true;

      showNext();
    });

    const timer = setTimeout(() => {
      isDue = true;

      showNext();
    }, imageDurationMs);

    return () => {
      isCancelled = true;

      clearTimeout(timer);
    };
  }, [index, isHeld, urls]);

  return urls.length > 0 ? index % urls.length : 0;
}
