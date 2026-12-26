import { cn } from "cn";
import Link from "next/link";

import { StatusBadge } from "#components/media/status-badge/status-badge.tsx";
import { PortraitCard } from "#components/portrait-card/portrait-card.tsx";

import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { LinkProps } from "next/link";
import type { MouseEventHandler } from "react";

export interface SeasonState {
  isRequested: boolean;
  state: MediaItemState;
}

export interface SeasonCardProps {
  title: string;
  posterUrl: string | null;
  /**
   * The show's page with the season open, or without it for the one that's open.
   */
  href: LinkProps<`/details/media/show/${string}`>["href"];
  onClick: MouseEventHandler<HTMLAnchorElement>;
  isOpen: boolean;
  /**
   * Whether another season is open, which this one steps back for.
   */
  isAside: boolean;
  /**
   * The state of the season's media item, if the season has been indexed.
   */
  season?: SeasonState | undefined;
}

/**
 * Season poster that opens the season on the show's page, with its state
 * badge, or an "Unrequested" badge if the season hasn't been indexed.
 */
export function SeasonCard({
  title,
  posterUrl,
  href,
  isOpen,
  isAside,
  season,
  onClick,
}: SeasonCardProps) {
  return (
    <Link
      href={href}
      // The season opens on this page, so there's nothing to load ahead or to show the progress of
      prefetch={false}
      data-prevent-progress
      aria-expanded={isOpen}
      className={cn(
        `
          block rounded-xl transition-opacity outline-none
          focus-visible:ring-2 focus-visible:ring-primary
        `,
        isAside &&
          `
            opacity-70
            hover:opacity-100
            focus-visible:opacity-100
          `,
      )}
      onClick={onClick}
    >
      <PortraitCard
        title={title}
        image={posterUrl}
        className={cn(
          `
            w-28
            md:w-32
            lg:w-36
          `,
          isOpen &&
            `
              ring-2 ring-primary
              hover:ring-primary
            `,
        )}
        topRight={
          <StatusBadge
            {...(season
              ? { isRequested: season.isRequested, state: season.state }
              : { isRequested: false })}
          />
        }
      />
    </Link>
  );
}
