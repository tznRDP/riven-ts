import { Loader2, RefreshCw, Search, X } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "#components/_ui/button.tsx";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "#components/_ui/input-group.tsx";
import { Label } from "#components/_ui/label.tsx";
import { Switch } from "#components/_ui/switch.tsx";
import { EmptyState } from "#components/empty-state/empty-state.tsx";

import { ManualScrapeReleaseList } from "./manual-scrape-release-list.tsx";
import { isShownByDefault, matchesSearch } from "./release-filters.ts";

import type { ManualScrapeReleaseListProps } from "./manual-scrape-release-list.tsx";

const formatCount = (count: number) => count.toLocaleString("en-GB");

const releasesText = (count: number) =>
  `${formatCount(count)} ${count === 1 ? "release" : "releases"}`;

export interface ManualScrapeReleasesProps extends ManualScrapeReleaseListProps {
  /** Whether a re-scrape is under way. */
  isRescraping?: boolean;
  /** Called to ask the scrapers for the item's releases again. */
  onRescrape: () => void;
}

/**
 * The releases Riven has for an item, to select one from when scraping by
 * hand. Until "Show all" is on, only the ones the ranking accepts and that
 * aren't known to be uncached show. A search narrows them down to the ones
 * with every word searched for, and Re-scrape asks the scrapers for new ones:
 * Scrape, while there are none.
 */
export function ManualScrapeReleases({
  releases,
  isRescraping = false,
  onRescrape,
  ...listProps
}: ManualScrapeReleasesProps) {
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const showAllId = useId();

  const isSearching = search.trim().length > 0;
  const matching = releases.filter((release) => matchesSearch(release, search));
  const shown = showAll ? matching : matching.filter(isShownByDefault);
  const hiddenMatchCount = matching.length - shown.length;

  let body =
    shown.length > 0 ? (
      <ManualScrapeReleaseList releases={shown} {...listProps} />
    ) : null;

  if (releases.length === 0) {
    body = isRescraping ? (
      <output className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Asking the scrapers for releases…
      </output>
    ) : (
      <EmptyState
        message="Riven hasn't found any releases for this yet"
        description="Scrape to ask the scrapers, or paste a magnet link."
      />
    );
  } else if (matching.length === 0) {
    body = <EmptyState message={`No releases match "${search.trim()}"`} />;
  } else if (shown.length === 0 && !isSearching) {
    body = (
      <EmptyState
        message="No cached releases pass your ranking"
        description={`Show all to see the ${releasesText(releases.length)} Riven has found.`}
        actionText="Show all"
        actionFn={() => {
          setShowAll(true);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="min-w-48 flex-1">
          <InputGroupInput
            aria-label="Search releases"
            placeholder="Search releases"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          {search.length > 0 && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear the search"
                onClick={() => {
                  setSearch("");
                }}
              >
                <X />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Button
          type="button"
          variant="secondary"
          disabled={isRescraping || listProps.isBusy}
          onClick={onRescrape}
        >
          {isRescraping ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          {releases.length === 0 ? "Scrape" : "Re-scrape"}
        </Button>
      </div>
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          {shown.length === releases.length
            ? releasesText(releases.length)
            : `Showing ${formatCount(shown.length)} of ${releasesText(releases.length)}`}
        </p>
        <div className="flex items-center gap-2">
          <Switch
            id={showAllId}
            size="sm"
            checked={showAll}
            onCheckedChange={setShowAll}
          />
          <Label htmlFor={showAllId} className="text-xs">
            Show all
          </Label>
        </div>
      </div>
      {releases.some(({ isCached }) => isCached === null) && (
        <p className="text-xs text-muted-foreground">
          Couldn&apos;t ask your downloader which of these it has cached.
        </p>
      )}
      <div className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto pr-1">
        {body}
        {isSearching && !showAll && hiddenMatchCount > 0 && (
          <p className="text-xs text-muted-foreground">
            {hiddenMatchCount === 1
              ? "1 more release matches among the hidden ones."
              : `${formatCount(hiddenMatchCount)} more releases match among the hidden ones.`}{" "}
            <Button
              type="button"
              variant="link"
              size="xs"
              className="h-auto p-0 text-xs"
              onClick={() => {
                setShowAll(true);
              }}
            >
              Show them
            </Button>
          </p>
        )}
      </div>
    </div>
  );
}
