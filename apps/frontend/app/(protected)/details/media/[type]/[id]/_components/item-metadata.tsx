import { cn } from "cn";
import { Suspense } from "react";

import { fly } from "#components/_animations/fly.ts";
import { Skeleton } from "#components/_ui/skeleton.tsx";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";
import { knownScores } from "#components/media/ratings-row/known-scores.ts";
// import { FileInformationPanel } from "#components/media/file-information-panel/file-information-panel.tsx";

import { CollectionBanner } from "./collection-banner/collection-banner.tsx";
import { MoreDetailsAside } from "./more-details-aside";
import { MoreDetailsPanel } from "./more-details-panel";
import { languageCode, shownReleaseDates } from "./more-details.ts";
import { PackSourceFile } from "./source-file/pack-source-file.tsx";
import { releaseGroup, releaseTags } from "./source-file/release-tags.ts";
import { SourceFile } from "./source-file/source-file.tsx";

import type {
  FileSize,
  IndexerData,
  MediaEntry,
  Stream,
  TmdbCollection,
  TmdbIndexerData,
  TmdbNetwork,
  TmdbNextEpisode,
  TmdbPersonRef,
  TmdbReleaseDate,
} from "#app/_types/__generated__/graphql.ts";

/** People named on the page, like a show's creators, who link to their pages */
type PersonRefs = Pick<TmdbPersonRef, "__typename" | "id" | "name">[] | null;

interface ItemMetadataProps {
  data: Pick<
    IndexerData,
    | "id"
    | "budget"
    | "revenue"
    | "originCountry"
    | "language"
    | "ratings"
    | "productionCompanies"
    | "homepage"
    | "imdbId"
    | "type"
  > & {
    releaseDates?:
      | Pick<TmdbReleaseDate, "__typename" | "type" | "date">[]
      | null;
    /** The collection the movie is part of, if any */
    collection?: Pick<
      TmdbCollection,
      "__typename" | "id" | "name" | "backdropUrl"
    > | null;
    /** Details only shows have: how it's airing, where, and who made it */
    showStatus?: TmdbIndexerData["showStatus"];
    firstAirDate?: TmdbIndexerData["firstAirDate"];
    lastAirDate?: TmdbIndexerData["lastAirDate"];
    nextEpisode?: Pick<
      TmdbNextEpisode,
      "__typename" | "seasonNumber" | "episodeNumber" | "airDate"
    > | null;
    networks?: Pick<TmdbNetwork, "__typename" | "id" | "name">[] | null;
    createdBy?: PersonRefs;
    /** Who directed a movie */
    directors?: PersonRefs;
    /**
     * The item in riven's library, with the file riven pulled for it, if any.
     * A show riven grabbed in one release has that release, but no file.
     */
    mediaItem?: {
      __typename?: string;
      id?: string;
      activeStream?: Pick<Stream, "parsedData"> | null;
      mediaEntries?: (Pick<MediaEntry, "originalFilename" | "provider"> & {
        fileSize: Pick<FileSize, "size" | "units">;
      })[];
    } | null;
  };
  /**
   * `section` is a section of the page, below the cast. `aside` is laid out
   * for beside the overview.
   */
  variant?: "section" | "aside";
}

export function ItemMetadata({ data, variant = "section" }: ItemMetadataProps) {
  const details = {
    releaseDates: shownReleaseDates(data.releaseDates ?? []),
    budget: data.budget ?? null,
    revenue: data.revenue ?? null,
    originCountry: data.originCountry ?? [],
    language: languageCode(data.language),
    productionCompanies: data.productionCompanies ?? [],
    homepage: data.homepage ?? null,
    imdbId: data.imdbId ?? null,
    externalLinks: [],
    showId: data.type === "show" ? data.id : undefined,
    showStatus: data.showStatus ?? null,
    airDates: {
      firstAired: data.firstAirDate ?? null,
      lastAired: data.lastAirDate ?? null,
      nextEpisode: data.nextEpisode ?? null,
    },
    networks: data.networks ?? [],
    createdBy: data.createdBy ?? [],
    directors: data.directors ?? [],
  };

  const { mediaItem } = data;
  const [entry] = mediaItem?.mediaEntries ?? [];
  const parsedData = mediaItem?.activeStream?.parsedData;
  // A show's files are on its episodes, so its pack is looked up from them
  const showPackId =
    mediaItem?.__typename === "Show" && mediaItem.activeStream
      ? mediaItem.id
      : undefined;
  const source = entry ? (
    <SourceFile
      filename={entry.originalFilename}
      size={entry.fileSize.size}
      units={entry.fileSize.units}
      provider={entry.provider}
      tags={releaseTags(parsedData)}
      group={releaseGroup(parsedData)}
      variant={variant}
    />
  ) : (
    showPackId && (
      <ErrorFallback message="Failed to load the show's source.">
        <Suspense fallback={<Skeleton className="h-24 w-full" />}>
          <PackSourceFile showId={showPackId} variant={variant} />
        </Suspense>
      </ErrorFallback>
    )
  );

  const collection = data.collection && (
    <CollectionBanner
      id={data.collection.id}
      name={data.collection.name}
      backdropUrl={data.collection.backdropUrl}
    />
  );

  if (variant === "aside") {
    return (
      <div className={cn("h-full delay-400 animation-duration-400", fly)}>
        <MoreDetailsAside
          {...details}
          scores={knownScores(data.ratings)}
          source={source}
          collection={collection}
        />
      </div>
    );
  }

  return (
    <section
      className={cn(
        `
          mt-8 delay-600 animation-duration-400
          md:mt-12
        `,
        fly,
      )}
    >
      <div
        className="
          flex max-w-7xl flex-col gap-8
          lg:flex-row lg:gap-12
        "
      >
        <MoreDetailsPanel
          {...details}
          source={source}
          collection={collection}
        />
        {
          // data.mediaDetails.type === "movie" &&
          //   data.mediaDetails.filesystemEntries.length > 0 && (
          //     <FileInformationPanel
          //       entries={data.mediaDetails.filesystemEntries}
          //       fallbackMediaMetadata={data.mediaDetails.mediaMetadata}
          //       onDeleteEntry={() => {
          //         /* empty */
          //       }}
          //     />
          //   )
        }
      </div>
    </section>
  );
}
