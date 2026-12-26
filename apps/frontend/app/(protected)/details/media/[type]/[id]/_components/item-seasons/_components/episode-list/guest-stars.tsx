"use client";

import { useQuery } from "@apollo/client/react";
import { cn } from "cn";
import { useState } from "react";

import { Skeleton } from "#components/_ui/skeleton.tsx";

import { PeopleLinks } from "../../../people-links.tsx";
import { folded } from "./folded.ts";
import { createGuestStarsQuery } from "./guest-stars-query.ts";

import type { EpisodeLookup } from "./guest-stars-query.ts";

/** How many guest stars show before asking for the rest */
const shownCount = 8;

interface GuestStarsProps {
  episode: EpisodeLookup;
  isOpen: boolean;
  /** The part of the episode it comes after. */
  after: string;
}

/**
 * An episode's guest stars, each linking to their page. An episode without any
 * doesn't have the line.
 */
export function GuestStars({ episode, isOpen, after }: GuestStarsProps) {
  const { query, ...options } = createGuestStarsQuery(episode);
  const { data, loading } = useQuery(query, options);
  const guestStars = data?.tmdbItem.season?.episode?.guestStars ?? [];
  const isLoading = loading && !data;

  const [showsAll, setShowsAll] = useState(false);
  // What was loading keeps its line when there turn out to be none, so
  // nothing jumps under the pointer, until the episode closes
  const [keepsLine, setKeepsLine] = useState(isLoading);

  if (keepsLine && !isLoading && !isOpen) {
    setKeepsLine(false);
  }

  if (guestStars.length === 0 && !keepsLine) {
    return null;
  }

  const hiddenCount = showsAll ? 0 : guestStars.length - shownCount;

  return (
    <div
      data-part="guests"
      data-after={after}
      className={cn(
        "min-h-5 text-sm text-muted-foreground",
        !isOpen && [folded, "opacity-0"],
      )}
    >
      {isLoading && <Skeleton className="h-5 w-96 max-w-full" />}
      {guestStars.length > 0 && (
        <p className="[&_a]:whitespace-nowrap [&_a]:text-foreground">
          <span className="mr-2">Guest stars</span>
          <PeopleLinks
            people={showsAll ? guestStars : guestStars.slice(0, shownCount)}
          />
          {hiddenCount > 0 && (
            <button
              type="button"
              className="
                ml-2 cursor-pointer whitespace-nowrap transition-colors
                hover:text-foreground
              "
              onClick={() => {
                setShowsAll(true);
              }}
            >
              +{hiddenCount} more
            </button>
          )}
        </p>
      )}
    </div>
  );
}
