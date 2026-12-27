import type {
  Episode,
  MediaItem,
  MediaItemType,
  Movie,
  Season,
  Show,
} from "#app/_types/__generated__/graphql.ts";
import type { DateTime } from "luxon";
import type { ComponentType, HTMLAttributes } from "react";

interface PartOfShow {
  show: Pick<Show, "title" | "posterPath">;
}

export type EntertainmentItemData = Pick<
  MediaItem,
  "id" | "primaryExternalId" | "releaseDate" | "state" | "title"
> &
  (
    | ({ type: "season" } & PartOfShow &
        Pick<Season, "number" | "totalEpisodes">)
    | ({ type: "episode" } & PartOfShow &
        Pick<Episode, "number" | "seasonNumber" | "finaleType">)
    | ({ type: "movie" } & Pick<Movie, "genres" | "posterPath">)
    | ({ type: "show" } & Pick<Show, "posterPath">)
  );

/** What the calendar tells items apart by: their type, with specials on their own. */
export type CalendarItemType = MediaItemType | "special";

/** An item with what its entry in the calendar shows. */
export type CalendarEntry = EntertainmentItemData &
  Pick<Show, "posterPath"> & {
    displayType: CalendarItemType;
    /** The movie, or the show it's a part of. */
    name: string;
    /** The part of the show, e.g. `S01E01-E03`. */
    code?: string | null;
    /** What there is to say about it, e.g. `Series premiere · 3 episodes`. */
    details?: string | null;
  };

export interface CalendarDay {
  date: DateTime;
  dateKey: string;
  isCurrentMonth: boolean;
  items: CalendarEntry[];
}

export interface FilterOption {
  id: string;
  label: string;
  type: CalendarItemType;
  icon: ComponentType<HTMLAttributes>;
}
