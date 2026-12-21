"use client";

import { Loader2, X } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "#components/_ui/button.tsx";
import { Field, FieldLabel } from "#components/_ui/field.tsx";
import { Input } from "#components/_ui/input.tsx";

import { formatEpisodePosition } from "./episode-numbers.ts";
import { checkFileRows, toFileRows } from "./file-mapping.ts";
import { formatReleaseSize } from "./format-release-size.ts";

import type { FileRow, MappableEpisode, MappedFile } from "./file-mapping.ts";

/** How many of the episodes left without a file are named */
const NAMED_EPISODES = 8;

export interface ManualScrapeFilesProps {
  /** The release's name, for the heading. */
  releaseName: string;
  /** What's being scraped, like "Sweet Home: Season 2", for the messages. */
  title: string;
  /**
   * Whether a downloader has the release cached, which is how its files are
   * known. Null when that couldn't be checked.
   */
  isCached: boolean | null;
  /** The release's video files, mapped to episodes the way Riven would. */
  files: Parameters<typeof toFileRows>[0];
  /** The episodes the release can give files to. */
  episodes: MappableEpisode[];
  /** Whether the release is being started, which can't be done twice. */
  isStarting: boolean;
  /** Starts the release with its files mapped as accepted. */
  onAccept: (files: MappedFile[]) => void;
  /**
   * Starts the release without seeing its files, when the downloader couldn't
   * be asked for them: Riven maps them itself.
   */
  onSelectAnyway: () => void;
  /** Goes back without starting it. */
  onCancel: () => void;
}

/** The episodes left without a file, a few by name */
function describeEpisodesWithoutFile(episodes: MappableEpisode[]) {
  if (episodes.length === 0) {
    return "Every episode has a file.";
  }

  const named = episodes
    .slice(0, NAMED_EPISODES)
    .map(({ seasonNumber, number }) =>
      formatEpisodePosition(seasonNumber, number),
    )
    .join(", ");
  const others = episodes.length - NAMED_EPISODES;
  const more = others > 0 ? ` and ${others.toLocaleString("en-GB")} more` : "";

  return `No file for ${named}${more}. They keep what they have.`;
}

function FileRowFields({
  row,
  error,
  isMapped,
  onChange,
  onRemove,
}: {
  row: FileRow;
  error: string | undefined;
  isMapped: boolean;
  onChange: (row: FileRow) => void;
  onRemove: () => void;
}) {
  const errorId = useId();
  const seasonId = useId();
  const episodeId = useId();

  // Laid out like a release in the list: the name in mono, the size on the right
  return (
    <li className="rounded-md border border-white/10 bg-white/2 p-3">
      <div className="flex items-start justify-between gap-4">
        <p
          className="
            min-w-0 font-mono text-xs/relaxed break-all text-foreground
          "
          title={row.path}
        >
          {row.name}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <span className="text-sm text-foreground tabular-nums">
            {formatReleaseSize(row.size)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${row.name}`}
            onClick={onRemove}
          >
            <X />
          </Button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <Field className="w-20 gap-1">
          <FieldLabel
            htmlFor={seasonId}
            className="text-xs text-muted-foreground"
          >
            Season
          </FieldLabel>
          <Input
            id={seasonId}
            aria-label={`Season for ${row.name}`}
            aria-invalid={error !== undefined}
            aria-describedby={error ? errorId : undefined}
            inputMode="numeric"
            value={row.season}
            onChange={(event) => {
              onChange({ ...row, season: event.target.value });
            }}
          />
        </Field>
        <Field className="w-36 gap-1">
          <FieldLabel
            htmlFor={episodeId}
            className="text-xs text-muted-foreground"
          >
            Episode
          </FieldLabel>
          <Input
            id={episodeId}
            aria-label={`Episode for ${row.name}`}
            aria-invalid={error !== undefined}
            aria-describedby={error ? errorId : undefined}
            value={row.episodes}
            onChange={(event) => {
              onChange({ ...row, episodes: event.target.value });
            }}
          />
        </Field>
        {!error && !isMapped && (
          <span className="pb-2 text-xs text-muted-foreground">
            Not mapped, so it&apos;s left out
          </span>
        )}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}

/**
 * Manual Scrape's Files step, for a show, a season or an episode: the
 * release's video files, each with the season and episodes Riven mapped it
 * to, for the reader to check before it's downloaded. A double episode takes
 * a range like `22-23`, and a file can be removed, or left without episodes,
 * to leave it out. A release whose files couldn't be asked for can still be
 * selected, for Riven to map once it's downloaded. An uncached one can't, as
 * in the release list, and neither can one without video files, which Riven
 * couldn't map either.
 */
export function ManualScrapeFiles({
  releaseName,
  title,
  isCached,
  files,
  episodes,
  isStarting,
  onAccept,
  onSelectAnyway,
  onCancel,
}: ManualScrapeFilesProps) {
  const [rows, setRows] = useState(() => toFileRows(files));

  const heading = (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm font-medium">Files</h3>
      <p className="text-xs break-all text-muted-foreground">{releaseName}</p>
    </div>
  );

  if (isCached !== true || files.length === 0) {
    let message =
      "Riven couldn't ask your downloader for the release's files. Select it anyway, and Riven maps them itself once they're downloaded.";

    if (isCached === false) {
      message =
        "The release isn't cached on your downloader, so it can't be selected yet.";
    } else if (isCached) {
      message =
        "The release has no video files Riven can use, so it can't be selected.";
    }

    return (
      <section aria-label="Files" className="flex flex-col gap-3">
        {heading}
        <p className="text-sm text-muted-foreground">{message}</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          {isCached === null && (
            <Button
              type="button"
              disabled={isStarting}
              onClick={onSelectAnyway}
            >
              {isStarting && <Loader2 className="animate-spin" />}
              Select anyway
            </Button>
          )}
        </div>
      </section>
    );
  }

  const { checks, mappedFiles, episodesWithoutFile } = checkFileRows(
    rows,
    episodes,
    title,
  );
  const hasErrors = checks.some(({ error }) => error !== undefined);

  return (
    <section aria-label="Files" className="flex flex-col gap-3">
      {heading}
      <p className="text-xs text-muted-foreground">
        Riven mapped the files it could. Change a season or an episode, or
        remove a file to leave it out. A double episode takes a range, like
        22-23.
      </p>
      {rows.length > 0 ? (
        <ul className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto pr-1">
          {rows.map((row, index) => (
            <FileRowFields
              key={row.path}
              row={row}
              error={checks[index]?.error}
              isMapped={checks[index]?.mapping !== undefined}
              onChange={(changedRow) => {
                setRows(rows.with(index, changedRow));
              }}
              onRemove={() => {
                setRows(rows.toSpliced(index, 1));
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Every file was removed, so there&apos;s nothing to accept.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {describeEpisodesWithoutFile(episodesWithoutFile)}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          disabled={isStarting || hasErrors || mappedFiles.length === 0}
          onClick={() => {
            onAccept(mappedFiles);
          }}
        >
          {isStarting && <Loader2 className="animate-spin" />}
          Accept
        </Button>
      </div>
    </section>
  );
}
