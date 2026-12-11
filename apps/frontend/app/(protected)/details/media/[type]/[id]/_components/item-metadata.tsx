import { cn } from "cn";

import { fly } from "#components/_animations/fly.ts";
// import { FileInformationPanel } from "#components/media/file-information-panel/file-information-panel.tsx";

import { MoreDetailsPanel } from "./more-details-panel";

import type {
  IndexerData,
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
  };
}

export function ItemMetadata({ data }: ItemMetadataProps) {
  return (
    <section
      className={cn(
        // When the page is wide, this only shows beside the overview, level with its top
        `
          mt-8 delay-600 animation-duration-400
          md:mt-12
          details-wide:mt-0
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
          releaseDates={data.releaseDates ?? []}
          budget={data.budget ?? null}
          revenue={data.revenue ?? null}
          originCountry={data.originCountry ?? []}
          spokenLanguages={data.spokenLanguages ?? []}
          productionCompanies={data.productionCompanies ?? []}
          homepage={data.homepage ?? null}
          imdbId={data.imdbId ?? null}
          externalLinks={[]}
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
