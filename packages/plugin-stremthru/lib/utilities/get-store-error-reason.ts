import { ErrorResponse } from "../schemas/error-response.schema.ts";

import type { DataSourceHTTPError } from "@repo/util-plugin-sdk";

/**
 * Why StremThru, or the store behind it, says a request failed.
 *
 * @returns The store's message, or StremThru's error code if there's none
 */
export function getStoreErrorReason({ parsedBody }: DataSourceHTTPError) {
  const { data } = ErrorResponse.safeParse(parsedBody);

  return data?.error.message ?? data?.error.code;
}
