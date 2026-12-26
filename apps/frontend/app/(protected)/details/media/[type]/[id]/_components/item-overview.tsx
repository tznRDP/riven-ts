import { cn } from "cn";
import { startCase } from "es-toolkit";
import Link from "next/link";

import { toGenreAddress } from "#app/(protected)/lists/_utilities/list-media-types.ts";
import { fly } from "#components/_animations/fly.ts";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";
import { ItemStateBadge } from "#components/item-state-badge/item-state-badge.tsx";
import { knownScores } from "#components/media/ratings-row/known-scores.ts";
import { RatingsRow } from "#components/media/ratings-row/ratings-row.tsx";
import { PortraitCard } from "#components/portrait-card/portrait-card.tsx";

import { ItemActionToolbar } from "./item-action-toolbar/item-action-toolbar";
import { languageCode } from "./more-details.ts";
import { OriginalTitle } from "./original-title.tsx";

import type {
  IndexerData,
  MediaItem,
} from "#app/_types/__generated__/graphql.ts";
import type { OriginalTitleProps } from "./original-title.tsx";
import type { ReactNode } from "react";

interface ItemOverviewProps {
  data: Omit<IndexerData, "mediaItem"> &
    Pick<OriginalTitleProps, "originalTitle" | "romanisedOriginalTitle"> & {
      mediaItem?: Pick<MediaItem, "id" | "isRequested" | "state"> | null;
    };
  /**
   * Shown to the right of the overview when the page has room for it (`details-wide`), and hidden otherwise.
   * It has the item's language and ratings, so the overview leaves those out beside it.
   */
  aside?: ReactNode;
}

export function ItemOverview({ data, aside }: ItemOverviewProps) {
  const hasAside = Boolean(aside);
  const scores = knownScores(data.ratings);

  const details = [
    { detail: data.year },
    { detail: data.runtime },
    { detail: languageCode(data.language), isInAside: hasAside },
    { detail: data.certification },
    { detail: startCase(data.status) },
  ].filter(({ detail }) => Boolean(detail));

  return (
    <div
      className={cn(
        `
          grid grid-cols-1 gap-4
          lg:grid-cols-[auto_1fr] lg:gap-6
        `,
        hasAside && "details-wide:grid-cols-[auto_minmax(0,1fr)_auto]",
      )}
    >
      <div
        className={cn(
          `
            hidden delay-50 animation-duration-400
            lg:mx-0 lg:block
          `,
          fly,
        )}
      >
        <PortraitCard
          title={data.title}
          image={data.posterUrl}
          className="
            group w-48 rounded-xl shadow-2xl
            lg:w-64
          "
          showContent={false}
        />
      </div>
      <div className="flex flex-col gap-5">
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 delay-100 animation-duration-400",
            fly,
          )}
        >
          <div
            className="
              text-3xl font-black tracking-tight text-foreground drop-shadow-md
              sm:text-4xl
              lg:text-5xl
            "
          >
            <h1 className="inline">{data.title}</h1>
            {/* The word joiner keeps the asterisk on the line of the title's last word */}
            {"\u2060"}
            <OriginalTitle
              title={data.title}
              language={data.language}
              originalTitle={data.originalTitle}
              romanisedOriginalTitle={data.romanisedOriginalTitle}
            />
          </div>
          {data.mediaItem && (
            <ItemStateBadge
              className="inline-block h-8 px-3 py-1.5 text-sm font-medium"
              id={data.mediaItem.id}
              large
            />
          )}
        </div>
        <ErrorFallback message="Failed to load item action toolbar.">
          <ItemActionToolbar
            title={data.title}
            externalId={data.id}
            mediaType={data.type}
          />
        </ErrorFallback>
        <div
          className={cn(
            `
              flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm
              text-muted-foreground delay-200 animation-duration-400
              sm:gap-x-2.5
            `,
            fly,
          )}
        >
          {details.map(({ detail, isInAside }, i) => (
            <span
              key={detail}
              className={cn(
                `
                  flex items-center gap-x-1.5 whitespace-nowrap
                  sm:gap-x-2.5
                `,
                isInAside && "details-wide:hidden",
              )}
            >
              {detail}
              {i < details.length - 1 && <span className="text-border">•</span>}
            </span>
          ))}
        </div>
        {data.genres.length > 0 && (
          <div
            className={cn(
              `
                flex flex-wrap items-center gap-2 delay-250
                animation-duration-400
              `,
              fly,
            )}
          >
            {data.genres.map((genre) => (
              <Link
                key={genre.id}
                href={toGenreAddress(data.type, genre.id)}
                className="
                  rounded-xl border border-border bg-muted/50 px-3 py-1 text-sm
                  text-muted-foreground transition-colors
                  hover:border-foreground/25 hover:bg-muted
                  hover:text-foreground
                "
              >
                {genre.name}
              </Link>
            ))}
          </div>
        )}
        {scores && (
          <div className={cn(hasAside && "details-wide:hidden")}>
            <RatingsRow scores={scores} loading={false} />
          </div>
        )}
        <p
          className={cn(
            `
              max-w-4xl text-base/relaxed text-muted-foreground delay-350
              animation-duration-400
            `,
            fly,
          )}
        >
          {data.overview}
        </p>
      </div>
      {hasAside && (
        <div
          className="
            hidden
            details-wide:ml-6 details-wide:block details-wide:w-160
          "
        >
          {aside}
        </div>
      )}
    </div>
  );
}
