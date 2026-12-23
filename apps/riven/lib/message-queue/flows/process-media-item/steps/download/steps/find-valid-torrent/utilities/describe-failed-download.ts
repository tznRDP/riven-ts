import { getDebridServiceName } from "@repo/util-plugin-sdk/utilities/debrid-service-name";
import { StatusCodes } from "@repo/util-plugin-sdk/utilities/status-codes";

import type { MediaItemDownloadRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.download-requested.event";

export type FailedDownload = Extract<
  MediaItemDownloadRequestedResponse,
  { success: false }
>;

/** What the status codes a downloader is known to answer with come down to */
const statusCodeDescriptions: Partial<Record<number, string>> = {
  [StatusCodes.ACCEPTED]:
    "doesn't have the release ready, as it isn't cached there.",
  [StatusCodes.NOT_FOUND]:
    "couldn't find the release (404). Try it again later, or select another.",
  [StatusCodes.TOO_MANY_REQUESTS]:
    "is getting too many requests (429). Try it again in a few minutes.",
  [StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS]:
    "can't offer the release for legal reasons (451).",
};

/** Ends a text with a full stop, unless it ends a sentence already */
export const toSentence = (text: string) =>
  /[!.?]$/u.test(text) ? text : `${text}.`;

/** Where a release would come from, as the person who picked it knows it */
export const getDownloaderName = (
  pluginName: string,
  provider: string | null,
) => (provider ? getDebridServiceName(provider) : pluginName);

/**
 * Why a downloader couldn't get a release picked by hand, for the person who
 * picked it.
 */
export function describeFailedDownload(
  downloaderName: string,
  { statusCode, reason }: FailedDownload,
) {
  const description =
    statusCodeDescriptions[statusCode] ??
    toSentence(
      [`couldn't get the release (${statusCode.toString()})`, reason]
        .filter(Boolean)
        .join(": "),
    );

  return `${downloaderName} ${description}`;
}
