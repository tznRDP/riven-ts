import { setTimeout } from "node:timers/promises";

import type { ApolloServerContext } from "#graphql/context.ts";

/**
 * How long a page waits for an answer from another source before it shows the
 * item without it. The answer is still kept for the next visit.
 */
const lookupTimeoutMs = 3000;

/**
 * Waits for a lookup at another source, but not for long, and does without it if
 * it fails.
 *
 * @param lookup The lookup, which has already started
 * @param description What's being looked up, e.g. `IMDb rating of Arcane`
 * @returns The answer, or `null` without one
 */
export async function lookUp<T>(
  lookup: Promise<T>,
  description: string,
  { logger }: Pick<ApolloServerContext, "logger">,
): Promise<T | null> {
  try {
    return await Promise.race([
      lookup,
      setTimeout(lookupTimeoutMs, null, { ref: false }),
    ]);
  } catch (error) {
    logger.warn(`Unable to get the ${description}`, { err: error });

    return null;
  }
}
