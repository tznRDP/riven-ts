import { cn } from "cn";

import { RatingsRow } from "#components/media/ratings-row/ratings-row.tsx";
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

import type { RatingsRowProps } from "#components/media/ratings-row/ratings-row.tsx";
import type { MoreDetailsPanelProps } from "./more-details-panel.tsx";
import type { ReactNode } from "react";

interface MoreDetailsAsideProps extends MoreDetailsPanelProps {
  /** How long it is, like `131 minutes`. */
  runtime?: string | null | undefined;
  /** What it's rated, by who rated it. */
  scores?: RatingsRowProps["scores"];
}

const chipClassName = `
  rounded-xs border border-white/10 bg-white/5 px-2 py-1 text-xs
  text-muted-foreground
`;

const linkClassName = `
  rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium
  text-foreground transition-colors
  hover:bg-white/10
`;

/** A label with its value on the same line. */
function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <dt className="flex shrink-0 items-center gap-2 text-muted-foreground">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-foreground tabular-nums">
        {children}
      </dd>
    </div>
  );
}

/**
 * The same details as MoreDetailsPanel, laid out for beside the overview:
 * rows of label and value in two columns, with the links along the bottom.
 * It fills the height it's given, so the links line up with the bottom of
 * the poster.
 */
export function MoreDetailsAside({
  releaseDates,
  budget,
  revenue,
  originCountry,
  language,
  runtime,
  scores,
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
}: MoreDetailsAsideProps) {
  const duplicateCompanyNames = findDuplicateCompanyNames(productionCompanies);
  const airRows = airDates ? airDateRows(airDates) : [];
  const companies = productionCompanies ?? [];
  const hasLinks = Boolean(homepage ?? imdbId) || externalLinks.length > 0;

  const dates = releaseDates.length > 0 && (
    <dl key="dates" className="py-3">
      {releaseDates.map(({ type, date }) => {
        const { icon: Icon, label, short } = releaseTypes[type];

        return (
          <Row
            key={type}
            label={
              <>
                <Icon aria-hidden className="size-4 shrink-0" />
                <span title={label}>{short}</span>
              </>
            }
          >
            <time dateTime={date}>{formatCalendarDate(date)}</time>
          </Row>
        );
      })}
    </dl>
  );

  const airing = (Boolean(showStatus) || airRows.length > 0) && (
    <dl key="airing" className="py-3">
      {showStatus && <Row label="Status">{showStatus}</Row>}
      {airRows.map(({ label, episode, date }) => (
        <Row key={label} label={label}>
          {episode}
          {episode && date && " · "}
          {date && <time dateTime={date}>{formatCalendarDate(date)}</time>}
        </Row>
      ))}
    </dl>
  );

  const airsOn = networks.length > 0 && (
    <dl key="networks" className="flex flex-col gap-2 py-3">
      <dt className="text-muted-foreground">
        {networks.length === 1 ? "Network" : "Networks"}
      </dt>
      <dd className="flex flex-wrap gap-1.5">
        {networks.map((network) => (
          <span key={network.id} className={chipClassName}>
            {network.name}
          </span>
        ))}
      </dd>
    </dl>
  );

  const shownBudget = knownAmount(budget);
  const shownRevenue = knownAmount(revenue);
  const money = (shownBudget !== null || shownRevenue !== null) && (
    <dl key="money" className="py-3">
      {shownBudget !== null && (
        <Row label="Budget">
          {formatCurrency(shownBudget, "USD", wholeAmount)}
        </Row>
      )}
      {shownRevenue !== null && (
        <Row label="Revenue">
          {formatCurrency(shownRevenue, "USD", wholeAmount)}
        </Row>
      )}
    </dl>
  );

  const facts = (Boolean(runtime) ||
    Boolean(scores) ||
    originCountry.length > 0 ||
    Boolean(language)) && (
    <dl key="facts" className="py-3">
      {scores && (
        <Row label={scores.size === 1 ? "Rating" : "Ratings"}>
          <RatingsRow scores={scores} loading={false} compact />
        </Row>
      )}
      {runtime && <Row label="Runtime">{runtime}</Row>}
      {originCountry.length > 0 && (
        <Row label="Origin">{originCountry.join(", ")}</Row>
      )}
      {language && <Row label="Language">{language}</Row>}
    </dl>
  );

  const makers = companies.length > 0 && (
    <dl key="makers" className="flex flex-col gap-2 py-3">
      <dt className="text-muted-foreground">Production</dt>
      <dd className="flex flex-wrap gap-1.5">
        {companies.map((company) => (
          <span key={company.id} className={chipClassName}>
            {company.name}{" "}
            {duplicateCompanyNames.has(company.name.toLowerCase()) &&
              `[${company.originCountry}]`}
          </span>
        ))}
      </dd>
    </dl>
  );

  const creators = createdBy.length > 0 && (
    <dl key="creators" className="py-3">
      <Row label="Created by">
        <PeopleLinks people={createdBy} />
      </Row>
    </dl>
  );

  const directing = directors.length > 0 && (
    <dl key="directing" className="py-3">
      <Row label="Directed by">
        <PeopleLinks people={directors} />
      </Row>
    </dl>
  );

  // When it came out, what it cost and who directed it, or how a show airs and who created it, on the
  // left; what it's rated, how long it is and where it's from, who made it and where it airs on the
  // right. With nothing for the left, the right's groups get a column each.
  const when = [dates, money, directing, airing, creators].filter(Boolean);
  const where = [facts, makers, airsOn].filter(Boolean);
  const [first, second] = (
    when.length > 0 ? [when, where] : [where.slice(0, 1), where.slice(1)]
  ).filter((column) => column.length > 0);

  return (
    <section
      className="
        flex h-full flex-col border-l border-foreground/10 pl-8 text-sm
      "
    >
      {/* Beside the overview it's plain what this is, so only screen readers get a heading */}
      <h2 className="sr-only">More Details</h2>
      {collection}
      <div className={cn("grid", second && "grid-cols-2")}>
        {first && (
          <div
            className={cn(
              "min-w-0 divide-y divide-foreground/10",
              second && "pr-6",
            )}
          >
            {first}
          </div>
        )}
        {second && (
          <div
            className="
              min-w-0 divide-y divide-foreground/10 border-l
              border-foreground/10 pl-6
            "
          >
            {second}
          </div>
        )}
      </div>
      {source && (
        // Hidden if a show's pack turns out to have no files, so no empty strip is left
        <div
          className="
            border-t border-foreground/10 py-3
            empty:hidden
          "
        >
          {source}
        </div>
      )}
      {hasLinks && (
        <div
          className="
            mt-auto flex flex-wrap gap-2 border-t border-foreground/10 pt-4
          "
        >
          {homepage && (
            <a
              href={homepage}
              target="_blank"
              rel="external noopener noreferrer"
              className={linkClassName}
            >
              Website
            </a>
          )}
          {imdbId && (
            <a
              href={`https://www.imdb.com/title/${imdbId}/parentalguide/`}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClassName}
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
              className={linkClassName}
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
