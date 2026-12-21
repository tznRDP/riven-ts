"use client";

import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

import { useQuery } from "@apollo/client/react";
import { cn } from "cn";

import { fly } from "#components/_animations/fly.ts";
import { ListCarousel } from "#components/list-carousel/list-carousel.tsx";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";

import { GET_RECENTLY_ADDED } from "./_queries/get-recently-added.query";

import type { HTMLAttributes } from "react";

export function RecentlyAdded({
  className,
}: Pick<HTMLAttributes<HTMLDivElement>, "className">) {
  // Asks Riven again each time the row shows, as the copy kept from an earlier
  // visit misses what was added since
  const { data } = useQuery(GET_RECENTLY_ADDED, {
    fetchPolicy: "cache-and-network",
  });

  if (!data?.recentlyAdded.length) {
    return null;
  }

  const items = data.recentlyAdded
    .filter(
      (item): item is typeof item & { type: TopLevelMediaItemType } =>
        TopLevelMediaItemType.safeParse(item.type).success,
    )
    .map(({ primaryExternalId, title, posterUrl, type, year, state }) => ({
      // Details pages are keyed by the external ID, not Riven's own
      id: primaryExternalId,
      title,
      posterUrl,
      type,
      year,
      state,
    }));

  return (
    <div className={cn("flex flex-col gap-4 delay-100", fly, className)}>
      <SectionHeading title="Recently Added" />
      <ListCarousel items={items} />
    </div>
  );
}
