import { cn } from "cn";
import { Fragment } from "react";

import {
  releaseGroup,
  releaseTags,
} from "../../../source-file/release-tags.ts";
import { SourceFile } from "../../../source-file/source-file.tsx";
import { toGibibytes } from "../../../source-file/to-gibibytes.ts";
import { folded } from "./folded.ts";

import type { SeasonInLibraryFragment } from "../../_queries/season-in-library.fragment.typegen.ts";

export type EpisodeInLibrary = SeasonInLibraryFragment["episodes"][number];

interface EpisodeSourceProps {
  file: EpisodeInLibrary["mediaEntries"][number];
  /** The release the file came from, for those riven shows it to. */
  release: EpisodeInLibrary["activeStream"];
  isOpen: boolean;
}

/** What file an episode has in a few words, for while it's closed. The open one's source file starts from them. */
export function EpisodeFileLine({ file, release, isOpen }: EpisodeSourceProps) {
  return (
    <div
      data-part="line"
      className={cn(
        `
          hidden self-center text-xs whitespace-nowrap text-muted-foreground
          tabular-nums
          @3xl/details:block
        `,
        isOpen ? [folded, "*:opacity-0"] : "[grid-area:file]",
      )}
    >
      {releaseTags(release?.parsedData)
        .slice(0, 2)
        .map((tag, index) => (
          <Fragment key={tag}>
            {/* In the same box as the tag it turns into, which doesn't show here */}
            <span
              data-part={`tag-${index.toString()}`}
              className="
                -mx-2.25 inline-block border border-transparent px-2 py-1
              "
            >
              {tag}
            </span>
            <span
              data-part={`dot-${index.toString()}`}
              className="mx-1 inline-block"
            >
              ·
            </span>
          </Fragment>
        ))}
      <span data-part="size" className="inline-block">
        {toGibibytes(file.fileSize.size)} GiB
      </span>
    </div>
  );
}

/** The file riven pulled for an open episode: under its text, or beside it on a wide page. */
export function EpisodeSourceFile({
  file,
  release,
  isOpen,
  after,
}: EpisodeSourceProps & {
  /** The part of the episode it comes after. */
  after: string;
}) {
  return (
    <div
      data-part="source"
      data-after={after}
      className={cn(
        `
          w-full max-w-4xl min-w-0 pt-4 text-sm
          details-wide:max-w-none details-wide:pt-0 details-wide:pl-8
        `,
        isOpen
          ? `
            relative mt-4 [grid-area:source]
            details-wide:mt-0
          `
          : [
              folded,
              // As wide as it is when it's open, so its lines break at the same words
              `
                top-2 right-12
                **:data-part:opacity-0
                details-wide:w-160
              `,
            ],
      )}
    >
      <span
        data-part="rule"
        className="
          absolute inset-x-0 top-0 h-px bg-foreground/10
          details-wide:inset-y-0 details-wide:right-auto details-wide:h-auto
          details-wide:w-px
        "
      />
      <SourceFile
        filename={file.originalFilename}
        size={toGibibytes(file.fileSize.size)}
        units="GiB"
        provider={file.provider}
        tags={releaseTags(release?.parsedData)}
        group={releaseGroup(release?.parsedData)}
      />
    </div>
  );
}
