import {
  releaseGroup,
  releaseName,
  releaseTags,
} from "../../../../source-file/release-tags.ts";

import type { ManualScrapeRelease } from "./manual-scrape-release-list.tsx";

/** Lowercase words, split where release names put dots, dashes or brackets */
function toWords(text: string) {
  return text
    .toLowerCase()
    .split(/[\s._\-[\]()]+/u)
    .filter((word) => word.length > 0);
}

/**
 * Whether a release shows before "Show all" is turned on: the one the item
 * uses, and the ones the ranking accepts that aren't known to be uncached.
 */
export function isShownByDefault({
  isCurrent,
  isCached,
  filteredReason,
}: ManualScrapeRelease) {
  return isCurrent || (filteredReason === null && isCached !== false);
}

/**
 * Whether a release matches a search: every word searched for has to be in
 * its name, tags, group or info hash, in any order. A blank search matches.
 */
export function matchesSearch(
  { stream: { infoHash }, parsedData }: ManualScrapeRelease,
  search: string,
) {
  const searchWords = toWords(search);

  if (searchWords.length === 0) {
    return true;
  }

  const releaseText = toWords(
    [
      releaseName(parsedData) ?? "",
      ...releaseTags(parsedData),
      releaseGroup(parsedData) ?? "",
      infoHash,
    ].join(" "),
  ).join(" ");

  return searchWords.every((word) => releaseText.includes(word));
}
