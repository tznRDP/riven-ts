import { Loader2 } from "lucide-react";
import { useId } from "react";

import { Badge } from "#components/_ui/badge.tsx";
import { Button } from "#components/_ui/button.tsx";

import {
  releaseGroup,
  releaseName,
  releaseTags,
} from "../../../../source-file/release-tags.ts";
import { formatReleaseSize } from "./format-release-size.ts";

import type { GetManualScrapeReleasesQuery } from "../_queries/get-manual-scrape-releases.query.typegen";

export type ManualScrapeRelease =
  GetManualScrapeReleasesQuery["manualScrapeReleases"][number];

export interface ManualScrapeReleaseListProps {
  /** The releases to show, in order. */
  releases: ManualScrapeRelease[];
  /** The info hash of the release being picked, if one is. */
  pickingInfoHash?: string | undefined;
  /** The info hash of the release being taken off the blacklist, if one is. */
  unblacklistingInfoHash?: string | undefined;
  /** Whether a pick or an unblacklisting is under way, so another can't start. */
  isBusy?: boolean;
  /** Called with a release's info hash to select it for the item. */
  onPick: (infoHash: string) => void;
  /** Called with a release's info hash to take it off the blacklist. */
  onUnblacklist: (infoHash: string) => void;
}

interface ReleaseRowProps extends Omit<
  ManualScrapeReleaseListProps,
  "releases"
> {
  release: ManualScrapeRelease;
}

function ReleaseRow({
  release: {
    stream: { infoHash },
    parsedData,
    isCurrent,
    isBlacklisted,
    isCached,
    size,
    rank,
    filteredReason,
  },
  pickingInfoHash,
  unblacklistingInfoHash,
  isBusy = false,
  onPick,
  onUnblacklist,
}: ReleaseRowProps) {
  const nameId = useId();
  const meta = [
    releaseGroup(parsedData),
    rank !== null && `Rank ${rank.toString()}`,
  ].filter(Boolean);

  const tags = releaseTags(parsedData);

  return (
    <li
      data-slot="manual-scrape-release"
      className="
        flex flex-col gap-2 rounded-md border border-white/10 p-3
        transition-colors
        hover:border-white/20 hover:bg-white/5
      "
    >
      <div className="flex items-start justify-between gap-4">
        <p
          id={nameId}
          className="font-mono text-xs/relaxed break-all text-foreground"
        >
          {releaseName(parsedData) ?? infoHash}
        </p>
        {size !== null && (
          <span className="shrink-0 text-sm text-foreground tabular-nums">
            {formatReleaseSize(size)}
          </span>
        )}
      </div>
      {(tags.length > 0 || meta.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="
                rounded-xs border border-white/10 bg-white/5 px-2 py-1 text-xs
                text-muted-foreground
              "
            >
              {tag}
            </span>
          ))}
          {meta.length > 0 && (
            <span className="ml-auto text-xs text-muted-foreground">
              {meta.join(" · ")}
            </span>
          )}
        </div>
      )}
      {filteredReason !== null && (
        <p className="text-xs text-muted-foreground">
          Your ranking filters it out: {filteredReason}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {isCurrent && <Badge>Current</Badge>}
          {isBlacklisted && (
            // The colours of the failed state's badge, as the destructive one is hard to read here
            <Badge variant="secondary" className="bg-red-600/80 text-red-50">
              Blacklisted
            </Badge>
          )}
          {isCached === true && (
            // The colours of the completed state's badge, so it doesn't look like the button
            <Badge
              variant="secondary"
              className="bg-emerald-600/80 text-emerald-50"
            >
              Cached
            </Badge>
          )}
          {isCached === false && <Badge variant="outline">Not cached</Badge>}
        </div>
        <div className="ml-auto flex gap-2">
          {isBlacklisted && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isBusy}
              aria-describedby={nameId}
              onClick={() => {
                onUnblacklist(infoHash);
              }}
            >
              {unblacklistingInfoHash === infoHash && (
                <Loader2 className="animate-spin" />
              )}
              Unblacklist
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            // Uncached releases can't be selected yet
            disabled={isBusy || isCached === false}
            aria-describedby={nameId}
            onClick={() => {
              onPick(infoHash);
            }}
          >
            {pickingInfoHash === infoHash && (
              <Loader2 className="animate-spin" />
            )}
            {isCurrent ? "Re-select" : "Select"}
          </Button>
        </div>
      </div>
    </li>
  );
}

/**
 * Releases to select one from when scraping by hand: each with its name, size
 * and tags, its rank or why the ranking filters it out, and whether the item
 * uses it now, it's blacklisted, or it's cached.
 */
export function ManualScrapeReleaseList({
  releases,
  ...rowProps
}: ManualScrapeReleaseListProps) {
  return (
    <ul className="flex flex-col gap-2">
      {releases.map((release) => (
        <ReleaseRow
          key={release.stream.infoHash}
          release={release}
          {...rowProps}
        />
      ))}
    </ul>
  );
}
