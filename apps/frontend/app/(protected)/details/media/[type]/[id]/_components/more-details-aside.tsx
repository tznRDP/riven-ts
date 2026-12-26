import { cn } from "cn";

import { RatingsRow } from "#components/media/ratings-row/ratings-row.tsx";
import { formatCurrency } from "#lib/utils/format-currency.ts";

import { AirDate } from "./air-date/air-date.tsx";
import {
  airDateRows,
  formatCalendarDate,
  formatCompanies,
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
  /** How long it is, or an episode of it, like `91 minutes`. */
  runtime?: string | null;
  /** Who it's for, like `R` or `TV-MA`. */
  certification?: string | null;
  /** What it's rated, by who rated it. */
  scores?: RatingsRowProps["scores"];
}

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

/** A label over names that can take up more than one line. */
function Names({ label, children }: { label: string; children: string }) {
  return (
    <dl className="flex flex-col gap-1 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="leading-relaxed text-foreground">{children}</dd>
    </dl>
  );
}

/**
 * The details of MoreDetailsPanel and those of the overview, laid out for
 * beside it: rows of label and value in two columns, with the links and the
 * ratings along the bottom.
 * It fills the height it's given, so the links line up with the bottom of
 * the poster.
 */
export function MoreDetailsAside({
  releaseDates,
  budget,
  revenue,
  originCountry,
  language,
  productionCompanies,
  homepage,
  imdbId,
  externalLinks,
  source,
  collection,
  showId,
  showStatus,
  airDates,
  networks = noneListed,
  createdBy = noneListed,
  directors = noneListed,
  runtime = null,
  certification = null,
  scores = null,
}: MoreDetailsAsideProps) {
  const airRows = airDates ? airDateRows(airDates) : [];
  const companies = formatCompanies(productionCompanies ?? []);
  const hasLinks = Boolean(homepage ?? imdbId) || externalLinks.length > 0;

  const dates = releaseDates.length > 0 && (
    <dl key="dates" className="py-2">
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
    <dl key="airing" className="py-2">
      {showStatus && <Row label="Status">{showStatus}</Row>}
      {airRows.map(({ label, episode, date }) => (
        <Row key={label} label={label}>
          <AirDate showId={showId} episode={episode} date={date} />
        </Row>
      ))}
    </dl>
  );

  const airsOn = networks.length > 0 && (
    <Names
      key="networks"
      label={networks.length === 1 ? "Network" : "Networks"}
    >
      {networks.map(({ name }) => name).join(", ")}
    </Names>
  );

  const shownBudget = knownAmount(budget);
  const shownRevenue = knownAmount(revenue);
  const money = (shownBudget !== null || shownRevenue !== null) && (
    <dl key="money" className="py-2">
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

  const basics = (Boolean(runtime ?? language) || originCountry.length > 0) && (
    <dl key="basics" className="py-2">
      {runtime && <Row label="Runtime">{runtime}</Row>}
      {originCountry.length > 0 && (
        <Row label="Origin">{originCountry.join(", ")}</Row>
      )}
      {language && <Row label="Language">{language}</Row>}
    </dl>
  );

  const makers = companies && (
    <Names key="makers" label="Production">
      {companies}
    </Names>
  );

  const creators = createdBy.length > 0 && (
    <dl key="creators" className="py-2">
      <Row label="Created by">
        <PeopleLinks people={createdBy} />
      </Row>
    </dl>
  );

  const directing = directors.length > 0 && (
    <dl key="directing" className="py-2">
      <Row label="Directed by">
        <PeopleLinks people={directors} />
      </Row>
    </dl>
  );

  // When it came out, what it cost and who directed it, or how a show airs and who created it, on the
  // left; how long it is, where it's from, who made it and where it airs on the right. With nothing
  // for the left, the right's groups get a column each.
  const when = [dates, money, directing, airing, creators].filter(Boolean);
  const where = [basics, makers, airsOn].filter(Boolean);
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
          <div className={cn("min-w-0", second && "pr-6")}>{first}</div>
        )}
        {second && (
          <div className="min-w-0 border-l border-foreground/10 pl-6">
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
      {(hasLinks || Boolean(scores ?? certification)) && (
        <div
          className="
            mt-auto flex flex-wrap items-center gap-2 border-t
            border-foreground/10 pt-4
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
          {certification && (
            <span
              className="
                rounded-xs border border-foreground/40 px-1.5 py-0.5 text-xs
                font-semibold text-foreground
              "
            >
              <span className="sr-only">Rated </span>
              {certification}
            </span>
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
          {scores && (
            <div className="ml-auto">
              <RatingsRow scores={scores} loading={false} compact />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
