import { cn } from "cn";
import Image from "next/image";

import { BackdropBackground } from "#components/media/backdrop-background/backdrop-background.tsx";
import { HeroBanner } from "#components/media/hero-banner/hero-banner.tsx";

import { ItemOverview } from "../[type]/[id]/_components/item-overview";
import { GlidingContent } from "./gliding-content.tsx";

import type { ComponentProps, ReactNode } from "react";

interface SingleMediaItemProps {
  indexerData: ComponentProps<typeof ItemOverview>["data"];
  slots: {
    seasonList?: ReactNode;
    castList?: ReactNode;
    itemMetadata?: ReactNode;
    /**
     * The item's metadata laid out for beside the overview. When the page has
     * room (`details-wide`), it shows there instead of `itemMetadata` below
     * the cast.
     */
    itemMetadataAside?: ReactNode;
    itemRecommendations?: ReactNode;
    similarItems?: ReactNode;
  };
}

export function SingleMediaItem({ indexerData, slots }: SingleMediaItemProps) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      {indexerData.backdropUrl && (
        <BackdropBackground
          image={
            <Image
              alt=""
              className="
                size-full object-cover opacity-30 blur-3xl transition-opacity
                duration-1000 ease-[easeOutCubic]
                starting:opacity-0
              "
              src={indexerData.backdropUrl}
              loading="lazy"
              fill
            />
          }
        />
      )}

      <div className="z-10 mx-auto flex size-full max-w-600 flex-col">
        <HeroBanner
          backdropUrl={indexerData.backdropUrl}
          logo={indexerData.logo ?? null}
          trailer={indexerData.trailer}
        />
        <div
          className="
            @container/details px-8 pb-24
            md:px-20
            lg:px-24
          "
        >
          <ItemOverview data={indexerData} aside={slots.itemMetadataAside} />
          {slots.seasonList}
          <GlidingContent>
            {slots.castList}
            <div
              className={cn(
                Boolean(slots.itemMetadataAside) && "details-wide:hidden",
              )}
            >
              {slots.itemMetadata}
            </div>
            {slots.itemRecommendations}
            {slots.similarItems}
          </GlidingContent>
        </div>
      </div>
    </div>
  );
}
