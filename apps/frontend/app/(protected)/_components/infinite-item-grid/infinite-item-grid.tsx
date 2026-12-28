"use client";

import { cn } from "cn";
import { sumBy } from "es-toolkit";
import { startTransition, useMemo, useState } from "react";

import { fly } from "#components/_animations/fly.ts";
import { ListItem } from "#components/list-item/list-item.tsx";
import { PortraitCardSkeleton } from "#components/portrait-card/portrait-card-skeleton.tsx";
import { MediaItemStatesProvider } from "#components/providers/media-item-states/media-item-states-provider.tsx";

import { LoadMoreButton } from "./load-more-button.tsx";

import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { ComponentProps } from "react";

type ListItemProps = ComponentProps<typeof ListItem>;

interface InfiniteItemGridProps<T extends ListItemProps["mediaItem"]> {
  initialData: Map<string, T>;
  fetchPage: (page: number) => Promise<Map<string, T>>;
  noItemsFoundMessage: string;
  /**
   * Builds each item's link. Defaults to a movie's, show's or person's details,
   * and to what a studio made.
   */
  getItemHref?: (item: T) => NonNullable<ListItemProps["href"]>;
  /**
   * Allows items to be selected. Requires a `CardSelectionProvider` ancestor.
   */
  isSelectable?: boolean;
  /**
   * Flies each page's items in with a staggered delay as they load.
   */
  isAnimated?: boolean;
  /**
   * A line under an item's card, like the character an actor played.
   */
  getItemCaption?: (item: T) => string | null | undefined;
  /**
   * How many items the list holds in all, when it's known, so Load More only
   * shows while there are more to load.
   */
  totalItems?: number;
  refreshedPages?: Map<string, T>[] | undefined;
  isRefreshing?: boolean;
}

function getDefaultItemHref({ id, type }: ListItemProps["mediaItem"]) {
  switch (type) {
    case "person": {
      return `/details/person/${id}` as const;
    }
    case "company": {
      return `/explore?studio=${id}` as const;
    }
    case "movie":
    case "show": {
      return `/details/media/${type}/${id}` as const;
    }
  }
}

/** Whether an item can be in the library, unlike people and studios. */
const isMediaItem = <T extends ListItemProps["mediaItem"]>(
  item: T,
): item is T & { type: TopLevelMediaItemType } =>
  item.type === "movie" || item.type === "show";

/**
 * Grid items for a paged list that appends the next page from a Load More
 * button, which also loads automatically when scrolled into view. Render
 * inside `ItemGrid`.
 */
export function InfiniteItemGrid<T extends ListItemProps["mediaItem"]>({
  initialData,
  fetchPage,
  noItemsFoundMessage,
  getItemHref = getDefaultItemHref,
  isSelectable = false,
  isAnimated = false,
  getItemCaption,
  totalItems,
  refreshedPages,
  isRefreshing = false,
}: InfiniteItemGridProps<T>) {
  // Kept per page so each page's animation is staggered from its own first item
  const [loadedPages, setLoadedPages] = useState<Map<string, T>[]>([
    initialData,
  ]);
  const [page, setPage] = useState(1);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(
    totalItems === undefined || initialData.size < totalItems,
  );
  const [shownRefresh, setShownRefresh] = useState(refreshedPages);

  if (refreshedPages && refreshedPages !== shownRefresh) {
    setShownRefresh(refreshedPages);
    setLoadedPages(refreshedPages);
    setHasMore(
      totalItems === undefined ||
        sumBy(refreshedPages, ({ size }) => size) < totalItems,
    );
  }

  // Each page looks up its own items' states, so loading a page asks only about its items
  const pages = useMemo(
    () =>
      loadedPages.map((pageItems, index) => ({
        key: index,
        entries: [...pageItems],
        mediaItems: [...pageItems.values()].filter((item) => isMediaItem(item)),
      })),
    [loadedPages],
  );

  if (initialData.size === 0) {
    return <p>{noItemsFoundMessage}</p>;
  }

  return (
    <>
      {pages.map(({ key: pageKey, entries, mediaItems }) => (
        <MediaItemStatesProvider key={pageKey} items={mediaItems}>
          {entries.map(([key, item], index) => {
            const caption = getItemCaption?.(item);

            return (
              <div
                key={key}
                className={cn(
                  "w-full",
                  isAnimated && ["animation-duration-700", fly],
                )}
                style={
                  isAnimated
                    ? { animationDelay: `${(index * 30).toString()}ms` }
                    : undefined
                }
              >
                {/* The card keeps its own 2:3 shape, so a caption goes under it */}
                <ListItem
                  mediaItem={item}
                  href={getItemHref(item)}
                  isSelectable={isSelectable}
                />
                {caption && (
                  <p
                    title={caption}
                    className="
                      mt-2 truncate text-center text-xs text-muted-foreground
                    "
                  >
                    {caption}
                  </p>
                )}
              </div>
            );
          })}
        </MediaItemStatesProvider>
      ))}
      {isFetchingMore &&
        [...Array.from({ length: 12 }).keys()].map((i) => (
          <div key={i} className="aspect-2/3 w-full">
            <PortraitCardSkeleton />
          </div>
        ))}
      <div className="col-span-full mt-4 flex justify-center">
        {hasMore && !isRefreshing && (
          <LoadMoreButton
            // Loads as it comes into view. After a short page it's still there, so each page gets a button of its own.
            key={page}
            loading={isFetchingMore}
            onLoadMore={() => {
              setIsFetchingMore(true);

              startTransition(async () => {
                const result = await fetchPage(page + 1);
                const newItems = new Map(
                  [...result].filter(
                    ([key]) =>
                      !loadedPages.some((pageItems) => pageItems.has(key)),
                  ),
                );
                const hasResults = newItems.size > 0;
                const loadedCount = loadedPages.reduce(
                  (count, pageItems) => count + pageItems.size,
                  newItems.size,
                );

                setHasMore(
                  hasResults &&
                    (totalItems === undefined || loadedCount < totalItems),
                );

                if (hasResults) {
                  setLoadedPages((prevPages) => [...prevPages, newItems]);
                  setPage((prevPage) => prevPage + 1);
                }

                setIsFetchingMore(false);
              });
            }}
          />
        )}
      </div>
    </>
  );
}
