"use client";

import { useState } from "react";

import { ListPage } from "#app/(protected)/lists/_components/list-page.tsx";
import { TrendingListFilters } from "#app/(protected)/lists/trending/_components/trending-list-filters/trending-list-filters.tsx";

import type { ListPageProps } from "#app/(protected)/lists/_components/list-page.tsx";
import type { TrendingListFiltersFormValues } from "#app/(protected)/lists/trending/_components/trending-list-filters/trending-list-filters.form-schema.ts";
import type { ListItem } from "#components/list-item/list-item.tsx";
import type { SortOptionValue } from "../trending-list-filters/constants.ts";
import type { MediaItemType } from "@repo/util-plugin-sdk/dto/enums/media-item-type.enum";
import type { ComponentProps } from "react";

export interface TrendingDiscoveryPageProps<
  T extends ComponentProps<typeof ListItem>["mediaItem"],
> extends Omit<ListPageProps<T>, "actions"> {
  mediaType: Extract<MediaItemType, "movie" | "show">;
}

export function TrendingDiscoveryPage<
  T extends ComponentProps<typeof ListItem>["mediaItem"],
>({
  initialData,
  fetchPage,
  emptyMessage,
  mediaType,
  title,
}: TrendingDiscoveryPageProps<T>) {
  const [activeFilters, setActiveFilters] =
    useState<TrendingListFiltersFormValues | null>(null);

  // oxlint-disable-next-line no-unused-vars react/hook-use-state
  const [_activeSort, setActiveSort] = useState<SortOptionValue | null>(null);

  return (
    <ListPage
      title={title}
      initialData={initialData}
      fetchPage={fetchPage}
      emptyMessage={emptyMessage}
      actions={
        <TrendingListFilters
          hasActiveFilters={Boolean(activeFilters)}
          mediaType={mediaType}
          onApply={setActiveFilters}
          onClear={() => {
            setActiveFilters(null);
          }}
          onSortChange={(value) => {
            setActiveSort(value);
          }}
        />
      }
    />
  );
}
