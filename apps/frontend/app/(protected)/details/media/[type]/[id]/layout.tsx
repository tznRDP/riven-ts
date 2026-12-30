import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "#components/_ui/skeleton.tsx";
import { query } from "#lib/graphql/client.ts";

import { GET_MEDIA_ITEM } from "./_queries/get-media-item.query.ts";
import { MediaDetailsPage as MediaDetailsPageClient } from "./page.client.tsx";

async function getMediaItem(
  params: LayoutProps<"/details/media/[type]/[id]">["params"],
) {
  const { id, type } = await params;

  const parsedType = TopLevelMediaItemType.safeParse(type);

  if (!parsedType.success) {
    return null;
  }

  const { data } = await query({
    query: GET_MEDIA_ITEM,
    errorPolicy: "all",
    variables: {
      id,
      type: parsedType.data,
    },
  });

  return data?.tmdbItem ?? null;
}

export async function generateMetadata({
  params,
}: LayoutProps<"/details/media/[type]/[id]">) {
  const item = await getMediaItem(params);

  if (!item) {
    return {};
  }

  const { title, year } = item;

  return { title: year ? `${title} (${year.toString()})` : title };
}

async function MediaDetails({
  params,
}: Pick<LayoutProps<"/details/media/[type]/[id]">, "params">) {
  const item = await getMediaItem(params);

  if (!item) {
    return notFound();
  }

  return <MediaDetailsPageClient data={item} />;
}

function MediaDetailsSkeleton() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <title>Riven</title>
      <div className="mx-auto flex w-full max-w-600 flex-col">
        <div
          className="
            px-2
            md:px-4
          "
        >
          <Skeleton
            className="
              mb-6 h-[40vh] max-h-150 min-h-87.5 rounded-3xl
              md:mb-10
            "
          />
        </div>
        <div
          className="
            grid grid-cols-1 gap-4 px-8
            md:px-20
            lg:grid-cols-[auto_1fr] lg:gap-6 lg:px-24
          "
        >
          <Skeleton
            className="
              hidden aspect-2/3 w-64 rounded-xl
              lg:block
            "
          />
          <div className="flex flex-col gap-5">
            <Skeleton
              className="
                h-10 w-2/3
                lg:h-12
              "
            />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * A movie's or show's page. It's a layout, so a show stays on the page while
 * its seasons and episodes, which have addresses of their own, open on it.
 */
export default function MediaDetailsLayout({
  children,
  params,
}: LayoutProps<"/details/media/[type]/[id]">) {
  return (
    <>
      <Suspense fallback={<MediaDetailsSkeleton />}>
        <MediaDetails params={params} />
      </Suspense>
      {children}
    </>
  );
}
