import { StatusCodes } from "@repo/util-plugin-sdk/utilities/status-codes";

const notFoundStatuses = new Set<number>([
  StatusCodes.NOT_FOUND,
  StatusCodes.GONE,
]);

/**
 * Whether a failed stream link request is worth retrying with its release added to the debrid
 * service again: a server error, a 404 or a 410 there usually means the service lost the
 * torrent riven saved (TorBox clears out ones that go unused), not that the release itself is
 * gone. Whether the release is still cached decides between adding it again and picking
 * another.
 *
 * @param statusCode The HTTP status code returned from the stream link request
 * @returns True if the status code is a server error, a 404 or a 410
 */
export function isRefreshableStatusCode(statusCode: number) {
  return (
    notFoundStatuses.has(statusCode) || (statusCode >= 500 && statusCode <= 599)
  );
}
