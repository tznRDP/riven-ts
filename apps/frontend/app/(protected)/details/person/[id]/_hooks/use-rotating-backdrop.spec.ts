import { act, renderHook } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";

import {
  backdropDurationMs,
  useRotatingBackdrop,
} from "./use-rotating-backdrop.ts";

const backdrops = ["/arcane.jpg", "/bumblebee.jpg", "/true-grit.jpg"];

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

it("moves on to the next backdrop every few seconds, and back to the first after the last", async () => {
  fakeTimersAndImages(1000);

  const { result } = renderHook(() => useRotatingBackdrop(backdrops));

  expect(result.current).toBe("/arcane.jpg");

  await wait(backdropDurationMs);

  expect(result.current).toBe("/bumblebee.jpg");

  await wait(backdropDurationMs);

  expect(result.current).toBe("/true-grit.jpg");

  await wait(backdropDurationMs);

  expect(result.current).toBe("/arcane.jpg");
});

it("waits for the next backdrop to load before showing it", async () => {
  fakeTimersAndImages(backdropDurationMs + 2000);

  const { result } = renderHook(() => useRotatingBackdrop(backdrops));

  await wait(backdropDurationMs);

  expect(result.current).toBe("/arcane.jpg");

  await wait(2000);

  expect(result.current).toBe("/bumblebee.jpg");
});

it("stays on the only backdrop there is", async () => {
  fakeTimersAndImages(1000);

  const { result } = renderHook(() => useRotatingBackdrop(["/arcane.jpg"]));

  await wait(backdropDurationMs * 2);

  expect(result.current).toBe("/arcane.jpg");
});

it("stays on the first backdrop for viewers who prefer reduced motion", async () => {
  fakeTimersAndImages(1000);

  // The answer the page would get from a browser set to reduce motion
  const reducedMotion = Object.assign(
    globalThis.matchMedia("(prefers-reduced-motion: reduce)"),
    { matches: true },
  );

  vi.mocked(globalThis.matchMedia).mockReturnValueOnce(reducedMotion);

  const { result } = renderHook(() => useRotatingBackdrop(backdrops));

  await wait(backdropDurationMs * 2);

  expect(result.current).toBe("/arcane.jpg");
});

it("has no backdrop when there are none", () => {
  const { result } = renderHook(() => useRotatingBackdrop([]));

  expect(result.current).toBeNull();
});
