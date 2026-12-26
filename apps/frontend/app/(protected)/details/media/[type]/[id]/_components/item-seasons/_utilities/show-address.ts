/** What's open on a show's page: one of its seasons, and maybe one of that season's episodes. */
export interface OpenPart {
  season: number | null;
  episode: number | null;
}

/** The address of a show's page, with a season or an episode of it open. */
export function toShowAddress(showId: string, { season, episode }: OpenPart) {
  const show = `/details/media/show/${showId}` as const;

  if (season === null) {
    return show;
  }

  return episode === null
    ? (`${show}/seasons/${season.toString()}` as const)
    : (`${show}/seasons/${season.toString()}/episodes/${episode.toString()}` as const);
}

/**
 * Reads what's open on a show's page from its address.
 *
 * @returns What's open, or `null` if it's the address of some other page
 */
export function readShowAddress(
  showId: string,
  address: string,
): OpenPart | null {
  const show = toShowAddress(showId, { season: null, episode: null });
  const [season = null, episode = null] =
    address.slice(show.length).match(/\d+/gu)?.map(Number) ?? [];
  const open = { season, episode };

  // Only with nothing else in it than what's open
  return address === toShowAddress(showId, open) ? open : null;
}
