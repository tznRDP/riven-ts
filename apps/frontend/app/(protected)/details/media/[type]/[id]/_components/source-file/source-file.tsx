import { cn } from "cn";

import { providerName } from "./release-tags.ts";

export interface SourceFileProps {
  /** The file's name as riven got it. */
  filename: string;
  /** The file's size, in `units`. */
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
 * it came from, and the debrid service it came through.
 */
export function SourceFile({
  filename,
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
    group,
    provider && `via ${providerName(provider)}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-4">
        <span
          className={cn(
            "text-muted-foreground",
            inSection && "text-xs font-semibold tracking-wider uppercase",
          )}
        >
          Source file
        </span>
        {!inSection && (
          <span className="text-foreground tabular-nums">{fileSize}</span>
        )}
      </div>
      <p className="font-mono text-xs/relaxed break-all text-foreground">
        {filename}
      </p>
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
          <span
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
