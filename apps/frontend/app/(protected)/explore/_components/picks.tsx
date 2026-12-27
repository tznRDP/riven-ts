import { DateTime } from "luxon";

import { ListCarousel } from "#components/list-carousel/list-carousel.tsx";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";
import { interleave } from "#lib/utils/interleave.ts";

import { ViewAllLink } from "../../_components/view-all-link.tsx";
import { loadPicks } from "../_data-access/load-picks.ts";
import { toExploreAddress } from "../_utilities/explore-view.ts";
import { themeTitle } from "../_utilities/themes.ts";
import { FeaturedTitle } from "./featured-title.tsx";
import { SurpriseMe } from "./surprise-me.tsx";

import type { TitleType } from "../../_utilities/title-types.ts";
import type { PickedTitle } from "../_data-access/load-picks.ts";
import type { FeaturedPick } from "./featured-title.tsx";

/** How many titles of each row get to be the large one. */
const featuredPerRow = 3;

/** Leaves out what a card doesn't need, as all of it goes to the browser. */
const toCard = ({
  id,
  type,
  title,
  posterUrl,
  year,
  isRequestable,
}: PickedTitle) => ({
  id,
  type,
  title,
  posterUrl: posterUrl ?? null,
  year: year ?? null,
  isRequestable,
});

/** The large titles have a page to go to, something to say, and a picture. That one is only a blur, so a small one will do. */
const toFeatured = ({
  id,
  type,
  title,
  year,
  overview,
  genres,
  backdropUrl,
  isRequestable,
}: PickedTitle): FeaturedPick | [] =>
  isRequestable && overview && backdropUrl
    ? {
        id,
        type,
        title,
        year: year ?? null,
        overview,
        genres,
        backdropUrl: backdropUrl.replace("/original/", "/w780/"),
      }
    : [];

/** Days counted from the same day for everyone, in the server's time zone. */
const dayNumber = (now: DateTime) =>
  Math.floor(
    now.startOf("day").diff(DateTime.fromISO("2000-01-01"), "days").days,
  );

interface PicksProps {
  type: TitleType;
  /** How many sets to go on from today's */
  set: number;
}

/** What to browse when there's nothing in particular to search for: a large title, and three rows of picks that are new every day. */
export async function Picks({ type, set }: PicksProps) {
  const now = DateTime.now();
  const rows = await loadPicks(type, dayNumber(now) + set, now.year);
  const featured = interleave(
    rows.map(({ titles }) =>
      titles.flatMap(toFeatured).slice(0, featuredPerRow),
    ),
  );

  return (
    <div className="flex flex-col gap-12">
      <FeaturedTitle key={`${type}:${set.toString()}`} titles={featured}>
        <SurpriseMe type={type} />
      </FeaturedTitle>
      {rows.map(({ theme, titles }) => {
        const title = themeTitle(theme);

        return (
          <section key={theme} aria-label={title}>
            <div className="mb-1 flex items-center justify-between gap-3">
              <SectionHeading title={title} />
              <ViewAllLink
                href={toExploreAddress({ type, pick: theme })}
                label={`View All: ${title}`}
              />
            </div>
            <ListCarousel items={titles.map(toCard)} ignoreAnimation />
          </section>
        );
      })}
    </div>
  );
}
