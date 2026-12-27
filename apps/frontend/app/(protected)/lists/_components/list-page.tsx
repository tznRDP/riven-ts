import { InfiniteItemGrid } from "#app/(protected)/_components/infinite-item-grid/infinite-item-grid.tsx";
import { ItemGrid } from "#components/item-grid/item-grid.tsx";

import type { ListItem } from "#components/list-item/list-item.tsx";
import type { ComponentProps, ReactNode } from "react";

export interface ListPageProps<
  T extends ComponentProps<typeof ListItem>["mediaItem"],
> {
  title: string;
  initialData: Map<string, T>;
  fetchPage: (page: number) => Promise<Map<string, T>>;
  emptyMessage: string;
  /** Beside the title, like what switches between movies and shows */
  actions?: ReactNode;
  /** Names what the grid lists, so it starts over when `actions` switch it to something else */
  gridKey?: string;
}

/** A page with a title over a grid of posters that loads more as it scrolls. */
export function ListPage<
  T extends ComponentProps<typeof ListItem>["mediaItem"],
>({
  title,
  initialData,
  fetchPage,
  emptyMessage,
  actions,
  gridKey,
}: ListPageProps<T>) {
  return (
    <div
      className="
        group/list relative z-10 mx-auto flex w-full max-w-600 flex-col gap-6
        px-6 pt-6 pb-24
        md:px-12 md:pt-16 md:pb-12
        lg:px-16
      "
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1
            className="
              text-3xl font-black tracking-tight text-foreground drop-shadow-md
              sm:text-4xl
              lg:text-5xl
            "
          >
            {title}
          </h1>
          {actions}
        </div>
      </div>
      {/* Dimmed while a switch in the actions is on its way */}
      <div
        className="
          transition-opacity duration-300
          group-has-data-pending/list:opacity-50
        "
      >
        <ItemGrid>
          <InfiniteItemGrid
            key={gridKey}
            initialData={initialData}
            fetchPage={fetchPage}
            noItemsFoundMessage={emptyMessage}
          />
        </ItemGrid>
      </div>
    </div>
  );
}
