import { setTimeout } from "node:timers/promises";
import { expect, it, vi } from "vitest";

import { logger } from "#utilities/logger/logger.ts";

import { lookUp } from "./look-up.ts";

vi.mock(import("node:timers/promises"), { spy: true });

it("waits for the answer", async () => {
  await expect(
    lookUp(Promise.resolve("8.4"), "IMDb rating", { logger }),
  ).resolves.toBe("8.4");
});

it("does without an answer that takes more than three seconds", async () => {
  // Doesn't really wait for them
  vi.mocked(setTimeout).mockResolvedValue(null);

  await expect(
    lookUp(Promise.withResolvers().promise, "IMDb rating", { logger }),
  ).resolves.toBeNull();

  expect(setTimeout).toHaveBeenLastCalledWith(3000, null, {
    ref: false,
  });
});

it("does without an answer when the lookup fails, and says so in the log", async () => {
  const warn = vi.spyOn(logger, "warn");
  const error = new Error("MDBList is down");

  await expect(
    lookUp(Promise.reject(error), "IMDb rating", { logger }),
  ).resolves.toBeNull();

  expect(warn).toHaveBeenCalledExactlyOnceWith(
    "Unable to get the IMDb rating",
    { err: error },
  );
});
