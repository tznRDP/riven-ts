"use client";

import Link from "next/link";

import { isPlainClick } from "../item-seasons/_utilities/is-plain-click.ts";
import { scrollToEpisode } from "../item-seasons/_utilities/scroll-to-open.ts";
import { toShowAddress } from "../item-seasons/_utilities/show-address.ts";
import { textLinkClassName } from "../text-link.ts";

import type { PropsWithChildren } from "react";

type EpisodeLinkProps = PropsWithChildren<{
  /** The TVDB ID of the show whose page it's on. */
  showId: string;
  season: number;
  episode: number;
}>;

/** A link on a show's page to one of its episodes, which opens it there. */
export function EpisodeLink({
  showId,
  season,
  episode,
  children,
}: EpisodeLinkProps) {
  const address = toShowAddress(showId, { season, episode });

  return (
    <Link
      href={address}
      // The episode opens on this page, so there's nothing to load ahead or to show the progress of
      prefetch={false}
      data-prevent-progress
      className={textLinkClassName}
      onClick={(event) => {
        if (!isPlainClick(event)) {
          return;
        }

        event.preventDefault();

        const openEpisode =
          globalThis.location.pathname === address &&
          document.querySelector(`[data-episode="${episode.toString()}"]`);

        if (openEpisode) {
          scrollToEpisode(openEpisode);
        } else {
          // The show's seasons follow the address, and open what's in it
          globalThis.history.replaceState(null, "", address);
        }
      }}
    >
      {children}
    </Link>
  );
}
