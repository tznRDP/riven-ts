import { Cloud, Disc3, Ticket, Tv } from "lucide-react";
import { DateTime } from "luxon";

import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";
import { formatCurrency } from "#lib/utils/format-currency.ts";

import type {
  SpokenLanguage,
  ProductionCompany,
  TmdbReleaseDate,
  TmdbReleaseType,
} from "#app/_types/__generated__/graphql.ts";
import type { LucideIcon } from "lucide-react";

const releaseTypes = {
  limited_theatrical: { icon: Ticket, label: "Limited Theatrical Release" },
  theatrical: { icon: Ticket, label: "Theatrical Release" },
  digital: { icon: Cloud, label: "Digital Release" },
  physical: { icon: Disc3, label: "Physical Release" },
  tv: { icon: Tv, label: "TV Release" },
} as const satisfies Record<
  TmdbReleaseType,
  { icon: LucideIcon; label: string }
>;

interface MoreDetailsPanelProps {
  /**
   * When the movie comes out in each way, oldest first. Shows have none.
   */
  releaseDates: Pick<TmdbReleaseDate, "__typename" | "type" | "date">[];
  budget?: number | null;
  revenue?: number | null;
  originCountry: string[];
  spokenLanguages: SpokenLanguage[] | null;
  productionCompanies: ProductionCompany[] | null;
  homepage?: string | null;
  imdbId?: string | null;
  externalLinks: { key: string; label: string; url: string }[];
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
}: MoreDetailsPanelProps) {
  const duplicateCompanyNames = new Set(
    productionCompanies
      ?.filter(
        (company, index, self) =>
          index !== self.findIndex(({ name }) => name === company.name),
      )
      .map(({ name }) => name.toLowerCase()),
  );

  return (
    <div className="min-w-0 flex-1">
      <SectionHeading title="More Details" />
      {/* On the widest pages, the details flow down two columns beside the overview */}
      <div
        className="
          flex flex-col gap-6 text-sm
          details-wider:block details-wider:columns-2 details-wider:gap-x-12
          details-wider:*:mb-6 details-wider:*:break-inside-avoid
          details-wider:*:last:mb-0
        "
      >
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
          <div className="flex flex-wrap gap-x-12 gap-y-6">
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
          <div className="flex flex-wrap gap-x-12 gap-y-6">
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
