import { DateTime } from "luxon";

import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";
import { formatCurrency } from "#lib/utils/format-currency.ts";

import { findDuplicateCompanyNames, releaseTypes } from "./more-details.ts";

import type {
  SpokenLanguage,
  ProductionCompany,
} from "#app/_types/__generated__/graphql.ts";
import type { ShownReleaseDate } from "./more-details.ts";
import type { ReactNode } from "react";

export interface MoreDetailsPanelProps {
  /**
   * When the movie comes out in cinemas, digitally and on disc, oldest
   * first. Shows have none.
   */
  releaseDates: ShownReleaseDate[];
  budget?: number | null;
  revenue?: number | null;
  originCountry: string[];
  spokenLanguages: SpokenLanguage[] | null;
  productionCompanies: ProductionCompany[] | null;
  homepage?: string | null;
  imdbId?: string | null;
  externalLinks: { key: string; label: string; url: string }[];
  /** The file riven pulled for the item, if it has one. */
  source?: ReactNode;
  /** A link to the collection the movie is part of, if it is in one. */
  collection?: ReactNode;
}

export function MoreDetailsPanel({
  releaseDates,
  budget,
  revenue,
  originCountry,
  spokenLanguages,
  productionCompanies,
  homepage,
  imdbId,
  externalLinks,
  source,
  collection,
}: MoreDetailsPanelProps) {
  const duplicateCompanyNames = findDuplicateCompanyNames(productionCompanies);

  return (
    <div className="min-w-0 flex-1">
      <SectionHeading title="More Details" />
      <div className="flex flex-col gap-6 text-sm">
        {collection && <div className="max-w-xl">{collection}</div>}
        {releaseDates.length > 0 && (
          <div className="flex flex-col gap-2">
            <span
              className="
                text-xs font-semibold tracking-wider text-muted-foreground
                uppercase
              "
            >
              Release Dates
            </span>
            <ul className="flex flex-col gap-1.5">
              {releaseDates.map(({ type, date }) => {
                const { icon: Icon, label } = releaseTypes[type];

                return (
                  <li
                    key={type}
                    title={label}
                    className="flex items-center gap-2 text-foreground"
                  >
                    <Icon
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                    <span className="sr-only">{label}:</span>
                    <time dateTime={date}>
                      {/* Release dates are calendar dates, so are formatted in UTC */}
                      {DateTime.fromISO(date, { zone: "utc" }).toLocaleString(
                        DateTime.DATE_FULL,
                      )}
                    </time>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {Boolean(budget ?? revenue) && (
          <div className="flex flex-wrap gap-12">
            {budget && (
              <div className="flex min-w-30 flex-col gap-1">
                <span
                  className="
                    text-xs font-semibold tracking-wider text-muted-foreground
                    uppercase
                  "
                >
                  Budget
                </span>
                <span className="font-mono text-foreground">
                  {formatCurrency(budget, "USD")}
                </span>
              </div>
            )}
            {revenue && (
              <div className="flex min-w-30 flex-col gap-1">
                <span
                  className="
                    text-xs font-semibold tracking-wider text-muted-foreground
                    uppercase
                  "
                >
                  Revenue
                </span>
                <span className="font-mono text-foreground">
                  {formatCurrency(revenue, "USD")}
                </span>
              </div>
            )}
          </div>
        )}
        {(originCountry.length > 0 ||
          (spokenLanguages && spokenLanguages.length > 0)) && (
          <div className="flex flex-wrap gap-12">
            {originCountry.length > 0 && (
              <div className="flex min-w-30 flex-col gap-1">
                <span
                  className="
                    text-xs font-semibold tracking-wider text-muted-foreground
                    uppercase
                  "
                >
                  Origin
                </span>
                <span className="text-foreground">
                  {originCountry.join(", ")}
                </span>
              </div>
            )}
            {spokenLanguages && spokenLanguages.length > 0 && (
              <div className="flex min-w-30 flex-col gap-1">
                <span
                  className="
                    text-xs font-semibold tracking-wider text-muted-foreground
                    uppercase
                  "
                >
                  Languages
                </span>
                <span className="text-foreground">
                  {spokenLanguages
                    .map(({ englishName }) => englishName)
                    .join(", ")}
                </span>
              </div>
            )}
          </div>
        )}
        {productionCompanies && productionCompanies.length > 0 && (
          <div className="flex flex-col gap-2">
            <span
              className="
                text-xs font-semibold tracking-wider text-muted-foreground
                uppercase
              "
            >
              Production
            </span>
            <div className="flex flex-wrap gap-2">
              {productionCompanies.map((company) => {
                const isDuplicated = duplicateCompanyNames.has(
                  company.name.toLowerCase(),
                );

                return (
                  <span
                    key={company.id}
                    className="
                      rounded-xs border border-white/10 bg-white/5 px-2 py-1
                      text-xs text-muted-foreground
                    "
                  >
                    {company.name}{" "}
                    {isDuplicated && `[${company.originCountry}]`}
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {source}
        {(homepage ?? imdbId ?? externalLinks.length > 0) && (
          <div className="flex flex-col gap-2">
            <span
              className="
                text-xs font-semibold tracking-wider text-muted-foreground
                uppercase
              "
            >
              Links
            </span>
            <div className="flex flex-wrap gap-2">
              {homepage && (
                <a
                  href={homepage}
                  target="_blank"
                  rel="external noopener noreferrer"
                  className="
                    rounded-md border border-white/10 bg-white/5 px-3 py-1.5
                    text-xs font-medium text-foreground transition-colors
                    hover:bg-white/10
                  "
                >
                  Website
                </a>
              )}
              {imdbId && (
                <a
                  href={`https://www.imdb.com/title/${imdbId}/parentalguide/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="
                    rounded-md border border-white/10 bg-white/5 px-3 py-1.5
                    text-xs font-medium text-foreground transition-colors
                    hover:bg-white/10
                  "
                >
                  Parental Guide
                </a>
              )}
              {externalLinks.map((link) => (
                <a
                  key={link.key}
                  href={link.url}
                  target="_blank"
                  rel="external noopener noreferrer"
                  className="
                    rounded-md border border-white/10 bg-white/5 px-3 py-1.5
                    text-xs font-medium text-foreground transition-colors
                    hover:bg-white/10
                  "
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
