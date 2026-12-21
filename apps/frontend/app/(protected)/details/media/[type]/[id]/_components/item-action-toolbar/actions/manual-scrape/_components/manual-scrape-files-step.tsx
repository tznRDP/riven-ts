"use client";

import { useQuery } from "@apollo/client/react";

import { Skeleton } from "#components/_ui/skeleton.tsx";
import { ErrorDisplay } from "#components/error-display/error-display.tsx";

import { GET_MANUAL_SCRAPE_FILES } from "../_queries/get-manual-scrape-files.query.ts";
import { ManualScrapeFiles } from "./manual-scrape-files.tsx";

import type { ManualScrapeFilesProps } from "./manual-scrape-files.tsx";

export interface ManualScrapeFilesStepProps extends Omit<
  ManualScrapeFilesProps,
  "isCached" | "files" | "episodes"
> {
  /** The ID of the item being scraped. */
  mediaItemId: string;
  /** The release whose files are shown. */
  infoHash: string;
}

/**
 * Gets a release's files from Riven, mapped to episodes, for Manual Scrape's
 * Files step, and shows them once they're there.
 */
export function ManualScrapeFilesStep({
  mediaItemId,
  infoHash,
  ...props
}: ManualScrapeFilesStepProps) {
  const files = useQuery(GET_MANUAL_SCRAPE_FILES, {
    variables: { mediaItemId, infoHash },
    fetchPolicy: "network-only",
  });

  if (files.error) {
    return (
      <ErrorDisplay
        title="Couldn't get the release's files"
        errorMessage={files.error.message}
        retryAction={() => {
          void files.refetch();
        }}
      />
    );
  }

  if (!files.data) {
    return (
      <output
        aria-label="Getting the release's files"
        className="flex flex-col gap-2"
      >
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full" />
        ))}
      </output>
    );
  }

  const {
    isCached,
    files: releaseFiles,
    episodes,
  } = files.data.manualScrapeFiles;

  return (
    <ManualScrapeFiles
      {...props}
      isCached={isCached ?? null}
      files={releaseFiles}
      episodes={episodes}
    />
  );
}
