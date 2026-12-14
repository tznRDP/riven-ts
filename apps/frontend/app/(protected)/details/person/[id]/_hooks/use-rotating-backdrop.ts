import { useEffect, useState } from "react";

/** How long each backdrop shows before the next one fades in */
export const backdropDurationMs = 8000;

/**
 * Loads an image, so it fades in whole rather than drawing in as it arrives.
 * A backdrop that fails to load is shown anyway, as it would be on its own.
 */
const preload = (url: string) => {
  const image = new globalThis.Image();

  image.src = url;

  return image.decode().catch(() => undefined);
};

const prefersReducedMotion = () =>
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The backdrop to show, moving on to the next one every few seconds once it
 * has loaded, and back to the first after the last. Viewers who prefer
 * reduced motion stay on the first.
 *
 * @param urls The backdrops, in the order to show them
 */
export function useRotatingBackdrop(urls: readonly string[]) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const next = (index + 1) % urls.length;
    const nextUrl = urls[next];

    if (next === index || nextUrl === undefined || prefersReducedMotion()) {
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
    }, backdropDurationMs);

    return () => {
      isCancelled = true;

      clearTimeout(timer);
    };
  }, [index, urls]);

  return urls[index % urls.length] ?? null;
}
