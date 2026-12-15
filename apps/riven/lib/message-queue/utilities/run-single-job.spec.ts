import { setTimeout } from "node:timers/promises";
import { expect, vi } from "vitest";

import { it } from "#__tests__/test-context.ts";

import { runSingleJob } from "./run-single-job.ts";

it("gives up on a job that doesn't settle in time, and stops checking on it", async ({
  createMockJob,
}) => {
  // Nothing works on the mock queue, so the job never settles
  const job = await createMockJob({});
  const getState = vi.spyOn(job, "getState");

  // Whichever notices first: the polling, or the wait for the job's events
  await expect(runSingleJob(job, 500)).rejects.toThrow(/in time|timed out/u);

  const checks = getState.mock.calls.length;

  await setTimeout(1000);

  expect(getState).toHaveBeenCalledTimes(checks);
});
