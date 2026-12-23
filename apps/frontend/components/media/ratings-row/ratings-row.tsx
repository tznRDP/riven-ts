import { cn } from "cn";
import Image from "next/image";

import { fly } from "#components/_animations/fly.ts";

import type { Rating } from "#app/_types/__generated__/graphql.ts";

export interface RatingsRowProps {
  scores: Map<string, Rating> | null;
  loading: boolean;
  /** Sized and coloured as a value in a row of small text, and comes in along with it. */
  compact?: boolean;
}

/**
 * Row of external rating scores linking to each source, with a loading
 * skeleton.
 */
export function RatingsRow({
  loading,
  scores,
  compact = false,
}: RatingsRowProps) {
  if (loading) {
    return (
      <div className="flex gap-4">
        {[1, 2, 3].map((i) => (
          <div className="h-6 w-14 animate-pulse rounded-sm bg-muted" key={i} />
        ))}
      </div>
    );
  }

  if (!scores) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex items-center",
        compact ? "gap-4" : ["gap-5 delay-300 animation-duration-400", fly],
      )}
    >
      {[...scores.entries()].map(([key, score]) => (
        <a
          key={key}
          href={score.url}
          target="_blank"
          rel="external noopener noreferrer"
          className={cn(
            `
              inline-flex items-center gap-2 text-muted-foreground
              transition-colors
              hover:text-foreground
            `,
            compact &&
              `
                gap-1.5 text-foreground underline-offset-4
                hover:underline
              `,
          )}
        >
          {score.logo && (
            <Image
              src={`/rating-logos/${score.logo}`}
              alt={`${key} logo`}
              className={cn("size-6 object-contain", compact && "size-5")}
              width={24}
              height={24}
            />
          )}
          <span
            className={cn(
              "text-base font-semibold",
              compact && "text-sm font-normal",
            )}
          >
            {score.score}
          </span>
        </a>
      ))}
    </div>
  );
}
