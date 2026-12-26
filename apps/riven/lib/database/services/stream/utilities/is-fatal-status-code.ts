import { StatusCodes } from "@repo/util-plugin-sdk/utilities/status-codes";

// TODO: This should be handled on a per-plugin, per-provider basis

/**
 * A release blocked for legal reasons can't come back, and its debrid service
 * may still call it cached, so it's blacklisted. A 404 or a 410 usually only
 * means the service dropped the torrent riven saved, so those are refreshed
 * instead (see `isRefreshableStatusCode`).
 */
const fatalStatuses = new Set([StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS]);

/**
 * Validates a status code returned from a stream link request to determine if the torrent link is dead on a service
 *
 * @param statusCode The HTTP status code returned from the stream link request
 * @returns True if the status code indicates the torrent link is dead on a service
 */
export function isFatalStatusCode(statusCode: number) {
  return fatalStatuses.has(statusCode);
}
