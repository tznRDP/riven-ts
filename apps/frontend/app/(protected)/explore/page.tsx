import { Suspense } from "react";

import { Skeleton } from "#components/_ui/skeleton.tsx";

import { ExploreContent } from "./_components/explore-content.tsx";
import { ExploreLine } from "./_components/explore-line.tsx";
import {
  ExploreSkeleton,
  PicksSkeleton,
} from "./_components/explore-skeleton.tsx";

/**
 * Explore route: results for the `query` search param, or without one, picks to
 * browse, popular people and studios. Which of them is up to the tabs in its
 * layout, by the `type` search param.
 */
export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  return (
    <>
      <div
        className="
          z-10 row-start-2 mt-2 flex h-6 min-w-0 items-center gap-2
          whitespace-nowrap text-zinc-400
        "
      >
        <Suspense fallback={<Skeleton className="h-4 w-48" />}>
          <ExploreLine searchParams={searchParams} />
        </Suspense>
      </div>
      {/* Dimmed while a tab or a link to something else here is on its way */}
      <div
        className="
          col-span-full row-start-4 mt-8 min-w-0 transition-opacity duration-300
          group-has-data-pending/explore:opacity-50
          xl:row-start-3
        "
      >
        <Suspense
          fallback={
            <Suspense fallback={<PicksSkeleton />}>
              <ExploreSkeleton />
            </Suspense>
          }
        >
          <ExploreContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
