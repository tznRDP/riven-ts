import { Cloud, Disc3, Ticket, Tv } from "lucide-react";

import type {
  ProductionCompany,
  TmdbReleaseType,
} from "#app/_types/__generated__/graphql.ts";
import type { LucideIcon } from "lucide-react";

/**
 * How each kind of release is shown in More Details: its icon, its full
 * name, and a short name for rows with little room.
 */
export const releaseTypes = {
  limited_theatrical: {
    icon: Ticket,
    label: "Limited Theatrical Release",
    short: "Limited",
  },
  theatrical: {
    icon: Ticket,
    label: "Theatrical Release",
    short: "Theatrical",
  },
  digital: { icon: Cloud, label: "Digital Release", short: "Digital" },
  physical: { icon: Disc3, label: "Physical Release", short: "Physical" },
  tv: { icon: Tv, label: "TV Release", short: "TV" },
} as const satisfies Record<
  TmdbReleaseType,
  { icon: LucideIcon; label: string; short: string }
>;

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
