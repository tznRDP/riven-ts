"use client";

import { cn } from "cn";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef } from "react";

import { useIsAttended } from "../../_hooks/use-is-attended.ts";
import { useRotatingIndex } from "../../_hooks/use-rotating-index.ts";
import { ViewDetailsButton } from "./view-details-button.tsx";

import type { PickedTitle } from "../_data-access/load-picks.ts";
import type { ReactNode } from "react";

/** A title with a picture to show behind it */
export type FeaturedPick = Pick<
  PickedTitle,
  "id" | "type" | "title" | "year" | "overview" | "genres"
> & { backdropUrl: string };

interface FeaturedTitleProps {
  /** The titles to go through, in order. There has to be one. */
  titles: readonly FeaturedPick[];
  /** Goes beside View Details */
  children: ReactNode;
}

/**
 * One of the picks, large, with its picture blurred behind the page. It moves
 * on to the next every few seconds, but not under the mouse, or while one of
 * its buttons is focused.
 *
 * Its buttons stay where they are, whatever the title's length: what a title
 * doesn't need is left open above it.
 */
export function FeaturedTitle({ titles, children }: FeaturedTitleProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const isAttended = useIsAttended(sectionRef);
  const backdropUrls = useMemo(
    () => titles.map(({ backdropUrl }) => backdropUrl),
    [titles],
  );
  const index = useRotatingIndex(backdropUrls, isAttended);
  const title = titles[index];

  if (!title) {
    return null;
  }

  // The one before is still fading out while this one fades in
  const shownIndexes = new Set([
    (index + titles.length - 1) % titles.length,
    index,
  ]);
  const genres = title.genres
    .slice(0, 3)
    .map(({ name }) => name)
    .join(", ");

  return (
    <section
      ref={sectionRef}
      aria-label="Featured"
      className="
        flex min-h-76 max-w-3xl flex-col justify-end gap-4 py-2
        md:min-h-84 md:pt-0 md:pb-6
      "
    >
      {/* Behind the whole page, so also behind its title and tabs */}
      <div
        aria-hidden
        className="
          pointer-events-none fixed inset-x-0 top-0 -z-10 h-screen max-h-240
          mask-b-from-20%
        "
      >
        {titles.map(
          ({ id, type, backdropUrl }, titleIndex) =>
            shownIndexes.has(titleIndex) && (
              <Image
                key={`${type}:${id}`}
                alt=""
                src={backdropUrl}
                className={cn(
                  `
                    size-full object-cover blur-3xl transition-opacity
                    duration-1000
                    starting:opacity-0
                  `,
                  titleIndex === index ? "opacity-30" : "opacity-0",
                )}
                loading="eager"
                // The same small file that's loaded ahead of its turn
                unoptimized
                fill
              />
            ),
        )}
      </div>
      <div
        key={`${title.type}:${title.id}`}
        className="flex animate-in flex-col gap-4 duration-300 fade-in-20"
      >
        <p
          className="
            flex items-center gap-3 text-sm font-medium whitespace-nowrap
            text-white
            md:gap-4
          "
        >
          <span
            className="
              rounded-md border border-white/20 bg-white/10 px-2 py-1 text-xs
              leading-none font-bold tracking-wider uppercase
            "
          >
            {title.type === "show" ? "Series" : "Movie"}
          </span>
          {title.year && (
            <>
              <span aria-hidden className="text-white/40">
                |
              </span>
              <span>{title.year}</span>
            </>
          )}
          {genres && (
            <>
              <span aria-hidden className="text-white/40">
                |
              </span>
              <span className="min-w-0 truncate">{genres}</span>
            </>
          )}
        </p>
        <h2
          className="
            line-clamp-2 text-4xl/tight font-black tracking-tighter text-balance
            text-foreground drop-shadow-lg
            md:text-6xl md:leading-[1.1]
          "
        >
          {title.title}
        </h2>
        <p
          className="
            line-clamp-3 max-w-2xl text-lg text-zinc-300
            md:line-clamp-2 md:text-xl/relaxed
          "
        >
          {title.overview}
        </p>
      </div>
      <div className="flex flex-wrap gap-3 pt-2">
        <ViewDetailsButton asChild>
          <Link href={`/details/media/${title.type}/${title.id}`}>
            View Details
          </Link>
        </ViewDetailsButton>
        {children}
      </div>
    </section>
  );
}
