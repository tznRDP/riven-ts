import { Cloud, Disc3, Ticket } from "lucide-react";

import type {
  ProductionCompany,
  TmdbReleaseDate,
  TmdbReleaseType,
} from "#app/_types/__generated__/graphql.ts";
import type { LucideIcon } from "lucide-react";

/**
 * The kinds of release More Details shows, as Seerr does: its icon, its full
 * name, and a short name for rows with little room. Limited and TV releases
 * are left out.
 */
export const releaseTypes = {
  theatrical: {
    icon: Ticket,
    label: "Theatrical Release",
    short: "Theatrical",
  },
  digital: { icon: Cloud, label: "Digital Release", short: "Digital" },
  physical: { icon: Disc3, label: "Physical Release", short: "Physical" },
} as const satisfies Partial<
  Record<TmdbReleaseType, { icon: LucideIcon; label: string; short: string }>
>;

/** A release of one of the kinds More Details shows. */
export type ShownReleaseDate = Pick<TmdbReleaseDate, "date"> & {
  type: keyof typeof releaseTypes;
};

/**
 * Whether More Details shows a release of this kind.
 */
export const isShownRelease = <T extends Pick<TmdbReleaseDate, "type">>(
  release: T,
): release is T & Pick<ShownReleaseDate, "type"> =>
  Object.hasOwn(releaseTypes, release.type);

/**
 * The names (lowercased) that more than one production company has, so
 * those companies can show their country too.
 */
export function findDuplicateCompanyNames(
  productionCompanies: ProductionCompany[] | null,
) {
  return new Set(
    productionCompanies
      ?.filter(
        (company, index, self) =>
          index !== self.findIndex(({ name }) => name === company.name),
      )
      .map(({ name }) => name.toLowerCase()),
  );
}
