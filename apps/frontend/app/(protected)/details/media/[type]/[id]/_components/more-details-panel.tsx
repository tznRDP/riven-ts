import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";
import { formatCurrency } from "#lib/utils/format-currency.ts";

import {
  airDateRows,
  findDuplicateCompanyNames,
  formatCalendarDate,
  knownAmount,
  noneListed,
  releaseTypes,
  wholeAmount,
} from "./more-details.ts";
import { PeopleLinks } from "./people-links.tsx";

import type {
  SpokenLanguage,
  ProductionCompany,
} from "#app/_types/__generated__/graphql.ts";
import type { ShowAirDates, ShownReleaseDate } from "./more-details.ts";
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
  /** TMDB's status for a show, like Returning Series or Canceled. */
  showStatus?: string | null;
  /** When a show aired. Movies have no air dates. */
  airDates?: ShowAirDates;
  /** The networks and services a show airs on. */
  networks?: { id: string; name: string }[];
  /** The people who created a show. */
  createdBy?: { id: string; name: string }[];
  /** The people who directed a movie. */
  directors?: { id: string; name: string }[];
}

const factLabelClassName = `
  text-xs font-semibold tracking-wider text-muted-foreground uppercase
`;

const chipClassName = `
  rounded-xs border border-white/10 bg-white/5 px-2 py-1 text-xs
  text-muted-foreground
`;

/** A label in small capitals over its value. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-30 flex-col gap-1">
      <span className={factLabelClassName}>{label}</span>
      <span className="text-foreground">{children}</span>
    </div>
  );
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
  showStatus,
  airDates,
  networks = noneListed,
  createdBy = noneListed,
  directors = noneListed,
}: MoreDetailsPanelProps) {
  const duplicateCompanyNames = findDuplicateCompanyNames(productionCompanies);
  const airRows = airDates ? airDateRows(airDates) : [];
  const shownBudget = knownAmount(budget);
  const shownRevenue = knownAmount(revenue);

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
                    <time dateTime={date}>{formatCalendarDate(date)}</time>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {airRows.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className={factLabelClassName}>Air Dates</span>
            <ul className="flex flex-col gap-1.5">
              {airRows.map(({ label, episode, date }) => (
                <li key={label} className="flex items-center gap-2">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="text-foreground">
                    {episode}
                    {episode && date && " · "}
                    {date && (
                      <time dateTime={date}>{formatCalendarDate(date)}</time>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(Boolean(showStatus) ||
          createdBy.length > 0 ||
          directors.length > 0) && (
          <div className="flex flex-wrap gap-12">
            {showStatus && <Fact label="Status">{showStatus}</Fact>}
            {createdBy.length > 0 && (
              <Fact label="Created by">
                <PeopleLinks people={createdBy} />
              </Fact>
            )}
            {directors.length > 0 && (
              <Fact label="Directed by">
                <PeopleLinks people={directors} />
              </Fact>
            )}
          </div>
        )}
        {(shownBudget !== null || shownRevenue !== null) && (
          <div className="flex flex-wrap gap-12">
            {shownBudget !== null && (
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
                  {formatCurrency(shownBudget, "USD", wholeAmount)}
                </span>
              </div>
            )}
            {shownRevenue !== null && (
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
                  {formatCurrency(shownRevenue, "USD", wholeAmount)}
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
        {networks.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className={factLabelClassName}>
              {networks.length === 1 ? "Network" : "Networks"}
            </span>
            <div className="flex flex-wrap gap-2">
              {networks.map((network) => (
                <span key={network.id} className={chipClassName}>
                  {network.name}
                </span>
              ))}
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
