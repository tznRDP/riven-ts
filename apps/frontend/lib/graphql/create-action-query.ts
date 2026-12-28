import { getClient } from "./client.ts";

import type { query } from "./client.ts";

/**
 * The `query` to ask Riven with in a server action. A client isn't shared
 * across the whole request there, so the `query` shortcut would make one for
 * each query.
 */
export function createActionQuery(): typeof query {
  const client = getClient();

  return async (options) => client.query(options);
}
