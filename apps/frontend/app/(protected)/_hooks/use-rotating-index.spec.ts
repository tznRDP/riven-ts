import { act, renderHook } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";

import { imageDurationMs, useRotatingIndex } from "./use-rotating-index.ts";

const images = ["/arcane.jpg", "/bumblebee.jpg", "/true-grit.jpg"];

/**
 * Fakes the timers, and the browser's images with ones that take a while to
 * load, for this test only.
 *
 * @param loadMs How long each image takes to load
 */
const fakeTimersAndImages = (loadMs: number) => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "Image",
    class {
      public src = "";

      public decode() {
        return new Promise<void>((resolve) => {
          setTimeout(resolve, loadMs);
        });
      }
    },
  );
  onTestFinished(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
};

const wait = async (ms: number) => {
  await act(() => vi.advanceTimersByTimeAsync(ms));
};

it("moves on to the next image every few seconds, and back to the first after the last", async () => {
  fakeTimersAndImages(1000);

  const { result } = renderHook(() => useRotatingIndex(images));

  expect(result.current).toBe(0);

  await wait(imageDurationMs);

  expect(result.current).toBe(1);

  await wait(imageDurationMs);

  expect(result.current).toBe(2);

  await wait(imageDurationMs);

  expect(result.current).toBe(0);
});

it("waits for the next image to load before showing it", async () => {
  fakeTimersAndImages(imageDurationMs + 2000);

  const { result } = renderHook(() => useRotatingIndex(images));

  await wait(imageDurationMs);

  expect(result.current).toBe(0);

  await wait(2000);

  expect(result.current).toBe(1);
});

it("stays on the only image there is", async () => {
  fakeTimersAndImages(1000);

  const { result } = renderHook(() => useRotatingIndex(["/arcane.jpg"]));

  await wait(imageDurationMs * 2);

  expect(result.current).toBe(0);
});

it("stays on the first image for viewers who prefer reduced motion", async () => {
  fakeTimersAndImages(1000);

  // The answer the page would get from a browser set to reduce motion
  const reducedMotion = Object.assign(
    globalThis.matchMedia("(prefers-reduced-motion: reduce)"),
    { matches: true },
  );

  vi.mocked(globalThis.matchMedia).mockReturnValueOnce(reducedMotion);

  const { result } = renderHook(() => useRotatingIndex(images));

  await wait(imageDurationMs * 2);

  expect(result.current).toBe(0);
});

it("stays where it is while it's held, and takes its time again after that", async () => {
  fakeTimersAndImages(1000);

  const { result, rerender } = renderHook(
    ({ isHeld }) => useRotatingIndex(images, isHeld),
    { initialProps: { isHeld: false } },
  );

  await wait(imageDurationMs - 1000);

  rerender({ isHeld: true });

  await wait(imageDurationMs * 2);

  expect(result.current).toBe(0);

  rerender({ isHeld: false });

  await wait(imageDurationMs - 1000);

  expect(result.current).toBe(0);

  await wait(1000);

  expect(result.current).toBe(1);
});
