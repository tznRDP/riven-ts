import { cn } from "cn";

import { fly } from "#components/_animations/fly.ts";
// import { FileInformationPanel } from "#components/media/file-information-panel/file-information-panel.tsx";

import { CollectionBanner } from "./collection-banner/collection-banner.tsx";
import { MoreDetailsAside } from "./more-details-aside";
import { MoreDetailsPanel } from "./more-details-panel";
import { isShownRelease } from "./more-details.ts";
import { releaseGroup, releaseTags } from "./source-file/release-tags.ts";
import { SourceFile } from "./source-file/source-file.tsx";

import type {
  FileSize,
  IndexerData,
  MediaEntry,
  Stream,
  TmdbCollection,
  TmdbReleaseDate,
} from "#app/_types/__generated__/graphql.ts";

interface ItemMetadataProps {
  data: Pick<
    IndexerData,
    | "budget"
    | "revenue"
    | "originCountry"
    | "spokenLanguages"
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
    /** The item in riven's library, with the file riven pulled for it, if any */
    mediaItem?: {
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
    releaseDates: data.releaseDates?.filter(isShownRelease) ?? [],
    budget: data.budget ?? null,
    revenue: data.revenue ?? null,
    originCountry: data.originCountry ?? [],
    spokenLanguages: data.spokenLanguages ?? [],
    productionCompanies: data.productionCompanies ?? [],
    homepage: data.homepage ?? null,
    imdbId: data.imdbId ?? null,
    externalLinks: [],
  };

  const [entry] = data.mediaItem?.mediaEntries ?? [];
  const parsedData = data.mediaItem?.activeStream?.parsedData;
  const source = entry && (
    <SourceFile
      filename={entry.originalFilename}
      size={entry.fileSize.size}
      units={entry.fileSize.units}
      provider={entry.provider}
      tags={releaseTags(parsedData)}
      group={releaseGroup(parsedData)}
      variant={variant}
    />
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
