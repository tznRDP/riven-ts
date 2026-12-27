"use client";

import { useSearchParams } from "next/navigation";

import { Skeleton } from "#components/_ui/skeleton.tsx";
import { ItemGrid } from "#components/item-grid/item-grid.tsx";
import { ListCarouselSkeleton } from "#components/list-carousel/list-carousel-skeleton.tsx";
import { PortraitCardSkeleton } from "#components/portrait-card/portrait-card-skeleton.tsx";

import { toExploreView } from "../_utilities/explore-view.ts";
import { StudioGrid } from "./studio-grid.tsx";

const range = (length: number) => Array.from({ length }, (_, index) => index);

export function PicksSkeleton() {
  return (
    <div className="flex flex-col gap-12">
      <div
        className="
          flex min-h-76 max-w-3xl flex-col justify-end gap-4 py-2
          md:min-h-84 md:pt-0 md:pb-6
        "
      >
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-16 w-3/4" />
        <Skeleton className="h-16 w-full max-w-2xl" />
        <Skeleton className="mt-2 h-8 w-60" />
      </div>
      {range(3).map((row) => (
        <div key={row}>
          <Skeleton className="mb-5 h-7 w-56" />
          <ListCarouselSkeleton />
        </div>
      ))}
    </div>
  );
}

/** Stands in for what's on its way, in the shape it will have. */
export function ExploreSkeleton() {
  const { kind } = toExploreView(Object.fromEntries(useSearchParams()));

  if (kind === "picks") {
    return <PicksSkeleton />;
  }

  if (kind === "studios") {
    return (
      <StudioGrid>
        {range(24).map((index) => (
          <Skeleton key={index} className="aspect-video w-full rounded-xl" />
        ))}
      </StudioGrid>
    );
  }

  return (
    <ItemGrid>
      {range(18).map((index) => (
        <PortraitCardSkeleton key={index} />
      ))}
    </ItemGrid>
  );
}
