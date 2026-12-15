import { Loader2 } from "lucide-react";
import { useId } from "react";

import { Badge } from "#components/_ui/badge.tsx";
import { Button } from "#components/_ui/button.tsx";
import { EmptyState } from "#components/empty-state/empty-state.tsx";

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
  /** The releases Riven has for the item, in the order to show them. */
  releases: ManualScrapeRelease[];
  /** The info hash of the release being picked, if one is. */
  pickingInfoHash?: string | undefined;
  /** The info hash of the release being taken off the blacklist, if one is. */
  unblacklistingInfoHash?: string | undefined;
  /** Whether a pick or an unblacklisting is under way, so another can't start. */
  isBusy?: boolean;
  /** Called with a release's info hash to download it for the item. */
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
    stream: { infoHash, parsedData },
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

  return (
    <li
      data-slot="manual-scrape-release"
      className="flex flex-col gap-2 rounded-md border border-white/10 p-3"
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
      <div className="flex flex-wrap items-center gap-1.5">
        {isCurrent && <Badge>Current</Badge>}
        {isBlacklisted && (
          // The colours of the failed state's badge, as the destructive one is hard to read here
          <Badge variant="secondary" className="bg-red-600/80 text-red-50">
            Blacklisted
          </Badge>
        )}
        {isCached === true && <Badge variant="secondary">Cached</Badge>}
        {isCached === false && <Badge variant="outline">Not cached</Badge>}
        {releaseTags(parsedData).map((tag) => (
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
      {filteredReason !== null && (
        <p className="text-xs text-muted-foreground">
          Your ranking filters it out: {filteredReason}
        </p>
      )}
      <div className="flex justify-end gap-2">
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
          // Uncached releases can't be picked yet
          disabled={isBusy || isCached === false}
          aria-describedby={nameId}
          onClick={() => {
            onPick(infoHash);
          }}
        >
          {pickingInfoHash === infoHash && <Loader2 className="animate-spin" />}
          {isCurrent ? "Use again" : "Use this"}
        </Button>
      </div>
    </li>
  );
}

/**
 * The releases Riven has for an item, to pick one from when scraping by hand:
 * each with its name, size and tags, whether the item uses it now, whether
 * it's blacklisted or cached, and its rank or why the ranking filters it out.
 */
export function ManualScrapeReleaseList({
  releases,
  ...rowProps
}: ManualScrapeReleaseListProps) {
  if (releases.length === 0) {
    return (
      <EmptyState
        message="Riven hasn't found any releases for this yet"
        description="Paste a magnet link to use a release of your own."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {releases.some(({ isCached }) => isCached === null) && (
        <p className="text-xs text-muted-foreground">
          Couldn&apos;t ask your downloader which of these it has cached.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {releases.map((release) => (
          <ReleaseRow
            key={release.stream.infoHash}
            release={release}
            {...rowProps}
          />
        ))}
      </ul>
    </div>
  );
}
