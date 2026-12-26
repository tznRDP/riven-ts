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
  /**
   * `aside` labels it like the rows beside the overview, `section` like the
   * More Details section below the cast.
   */
  variant?: "aside" | "section";
}

/**
 * The file riven pulled for an item: its name, its size and the debrid service
 * it came through. What release it's from is in its name. For a show or season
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
  variant = "aside",
}: SourceFileProps) {
  const inSection = variant === "section";
  const fileSize = `${size.toString()} ${units}`;
  const origin = [
    fileCount !== undefined &&
      `${fileCount.toString()} ${fileCount === 1 ? "file" : "files"}`,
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
          <span className="flex gap-1 tabular-nums">
            {origin.length > 0 && (
              <span data-part="origin" className="text-muted-foreground">
                {origin.join(" · ")} ·
              </span>
            )}
            <span data-part="size" className="text-foreground">
              {fileSize}
            </span>
          </span>
        )}
      </div>
      <p
        data-part="path"
        className="font-mono text-xs/relaxed break-all text-foreground"
      >
        {filename}
      </p>
      {/* Below the cast everything lines up on the left, so the size and where it's from do as well */}
      {inSection && (
        <span className="text-xs text-muted-foreground">
          {[fileSize, ...origin].join(" · ")}
        </span>
      )}
    </div>
  );
}
