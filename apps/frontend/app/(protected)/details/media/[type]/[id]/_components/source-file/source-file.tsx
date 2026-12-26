import { getDebridServiceName } from "@repo/util-plugin-sdk/utilities/debrid-service-name";

import { cn } from "cn";

export interface SourceFileProps {
  /** What it's called above the name: `Source file`, or `Source` for a pack. */
  label?: string;
  /** The file's name as riven got it, or a pack's release name. */
  filename: string;
  /** How many files a pack gave the item's episodes. */
  fileCount?: number;
  /** The file's size, in `units`; for a pack, its files' total. */
  size: number;
  /** The units riven gave the size in, like `GiB`. */
  units: string;
  /** The debrid service it came through, like `torbox`. */
  provider?: string | null | undefined;
  /** Short tags for the release, like its resolution and codec. */
  tags: string[];
  /** The group that put out the release. */
  group?: string | undefined;
  /**
   * `aside` labels it like the rows beside the overview, `section` like the
   * More Details section below the cast.
   */
  variant?: "aside" | "section";
}

/**
 * The file riven pulled for an item: its name and size, tags for the release
 * it came from, and the debrid service it came through. For a show or season
 * riven grabbed in one release (a pack), the release and its files instead.
 *
 * Its parts are named with `data-part`, for an episode's to travel to their
 * places as it opens.
 */
export function SourceFile({
  label = "Source file",
  filename,
  fileCount,
  size,
  units,
  provider,
  tags,
  group,
  variant = "aside",
}: SourceFileProps) {
  const inSection = variant === "section";
  const fileSize = `${size.toString()} ${units}`;
  // Below the cast everything lines up on the left, so the size joins the rest
  const meta = [
    inSection && fileSize,
    fileCount !== undefined &&
      `${fileCount.toString()} ${fileCount === 1 ? "file" : "files"}`,
    group,
    provider && `via ${getDebridServiceName(provider)}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-4">
        <span
          data-part="label"
          className={cn(
            "text-muted-foreground",
            inSection && "text-xs font-semibold tracking-wider uppercase",
          )}
        >
          {label}
        </span>
        {!inSection && (
          <span data-part="size" className="text-foreground tabular-nums">
            {fileSize}
          </span>
        )}
      </div>
      <p
        data-part="path"
        className="font-mono text-xs/relaxed break-all text-foreground"
      >
        {filename}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((tag, index) => (
          <span
            key={tag}
            data-part={`tag-${index.toString()}`}
            className="
              rounded-xs border border-white/10 bg-white/5 px-2 py-1 text-xs
              text-muted-foreground
            "
          >
            {tag}
          </span>
        ))}
        {meta.length > 0 && (
          <span
            data-part="meta"
            className={cn(
              "text-xs text-muted-foreground",
              inSection ? "ml-1.5" : "ml-auto",
            )}
          >
            {meta.join(" · ")}
          </span>
        )}
      </div>
    </div>
  );
}
