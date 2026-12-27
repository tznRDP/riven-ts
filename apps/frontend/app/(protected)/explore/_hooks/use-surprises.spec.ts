import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useSurprises } from "./use-surprises.ts";

import type { fetchSurprises } from "../_actions/fetch-surprises.ts";

const mocks = vi.hoisted(() => ({
  fetchSurprises: vi.fn<typeof fetchSurprises>(),
}));

vi.mock(import("../_actions/fetch-surprises.ts"), () => mocks);

const createSurprises = (...titles: string[]) =>
  titles.map((title) => ({
    __typename: "TmdbIndexerData" as const,
    id: title,
    type: "movie" as const,
    title,
    posterUrl: `/${title}.jpg`,
    backdropUrl: null,
    year: 2019,
    overview: "",
    genres: [],
    isRequestable: true,
  }));

const renderSurprises = () => {
  const { result } = renderHook(() => useSurprises("all"));

  return {
    result,
    /** Asks for a surprise, and waits until it has gone through the posters. */
    surprise: async () => {
      await act(async () => {
        void result.current.surprise();

        await vi.advanceTimersByTimeAsync(5000);
      });
    },
    titleOf: () => result.current.titles[result.current.index]?.title,
  };
};

it.beforeEach(() => {
  mocks.fetchSurprises.mockReset();
  vi.useFakeTimers();
});

it.afterEach(() => {
  vi.useRealTimers();
});

it("comes up with each title once, and then with new ones", async () => {
  mocks.fetchSurprises
    .mockResolvedValueOnce(createSurprises("Heat", "Alien"))
    .mockResolvedValueOnce(createSurprises("Jaws"));

  const { surprise, titleOf, result } = renderSurprises();

  await surprise();

  expect(result.current.status).toBe("landed");
  expect(titleOf()).toBe("Heat");

  await surprise();

  expect(titleOf()).toBe("Alien");
  expect(mocks.fetchSurprises).toHaveBeenCalledOnce();

  await surprise();

  expect(titleOf()).toBe("Jaws");
});

it("goes through the others on the way to one, and stops when it's closed", async () => {
  mocks.fetchSurprises.mockResolvedValue(
    createSurprises("Heat", "Alien", "Jaws"),
  );

  const { result, titleOf } = renderSurprises();

  await act(async () => {
    void result.current.surprise();

    await vi.advanceTimersByTimeAsync(60);
  });

  expect(result.current.status).toBe("rolling");
  expect(titleOf()).toBe("Alien");

  await act(async () => {
    result.current.stop();

    await vi.advanceTimersByTimeAsync(5000);
  });

  expect(result.current.status).toBe("rolling");
  expect(titleOf()).toBe("Alien");
});

it("says so when there's nothing to come up with", async () => {
  mocks.fetchSurprises
    .mockRejectedValueOnce(new Error("TMDB is down"))
    .mockResolvedValueOnce(createSurprises("Heat"));

  const { surprise, titleOf, result } = renderSurprises();

  await surprise();

  expect(result.current.status).toBe("failed");

  // And it can be tried again
  await surprise();

  expect(titleOf()).toBe("Heat");
});
