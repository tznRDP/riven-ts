/**
 * Whether a failed stream link request is worth retrying with its release added to the debrid
 * service again: a server error there usually means the service lost the torrent riven saved
 * (TorBox clears out ones that go unused), not that the release itself is gone.
 *
 * @param statusCode The HTTP status code returned from the stream link request
 * @returns True if the status code is a server error
 */
export function isRefreshableStatusCode(statusCode: number) {
  return statusCode >= 500 && statusCode <= 599;
}
