import { formatImageUrl } from "./format-image-url.ts";

import type { EpisodeCredits } from "../schemas/episode-credits.schema.ts";
import type { CastMember } from "@repo/util-plugin-sdk/dto/types/cast-member.type";

type EpisodeCastMember = EpisodeCredits["cast"][number];

/**
 * Maps an episode's credited actors to cast members, each listed once.
 *
 * @returns The cast members, or `null` if there are none
 */
function toCastMembers(actors: EpisodeCastMember[]): CastMember[] | null {
  const castMembers = new Map<string, CastMember>();

  for (const actor of actors) {
    const id = actor.id.toString();

    if (!castMembers.has(id)) {
      castMembers.set(id, {
        id,
        name: actor.name,
        character: actor.character,
        profileUrl: formatImageUrl(actor.profile_path, "profile", "w185"),
      });
    }
  }

  return castMembers.size > 0 ? [...castMembers.values()] : null;
}

const byBilling = (a: EpisodeCastMember, b: EpisodeCastMember) =>
  a.order - b.order;

/**
 * Maps an episode's main cast, followed by its guest stars, to cast members.
 *
 * @returns The cast members, or `null` if there are none
 */
export const episodeCreditsToCastMembers = ({
  cast,
  guest_stars: guestStars,
}: EpisodeCredits) =>
  toCastMembers([
    ...cast.toSorted(byBilling),
    ...guestStars.toSorted(byBilling),
  ]);

/**
 * Maps an episode's guest stars to cast members, without those who are in its
 * main cast too.
 *
 * @returns The guest stars, or `null` if there are none
 */
export function episodeCreditsToGuestStars({
  cast,
  guest_stars: guestStars,
}: EpisodeCredits) {
  const mainCast = new Set(cast.map(({ id }) => id));

  return toCastMembers(
    guestStars.filter(({ id }) => !mainCast.has(id)).toSorted(byBilling),
  );
}
