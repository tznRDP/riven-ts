"use client";

import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { Book, Search } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { FormProvider } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "#components/_ui/button.tsx";
import { ItemGrid } from "#components/item-grid/item-grid.tsx";
import { PageShell } from "#components/page-shell/page-shell.tsx";
import { CardSelectionProvider } from "#components/providers/card-selection-provider.tsx";

import { InfiniteItemGrid } from "../_components/infinite-item-grid/infinite-item-grid";
import { searchLibrary } from "./_actions/search.action";
import { LibraryMessage } from "./_components/library-message";
import { LibrarySearchInputs } from "./_components/library-search-inputs";
import { LibrarySelectionBar } from "./_components/library-selection-bar.tsx";
import { LibrarySearchForm } from "./_schemas/library-search.form-schema";
import { itemCountLabel } from "./_utilities/library-action-copy.ts";

import type { MediaItem } from "#app/_types/__generated__/graphql.ts";
import type { LibrarySearchFormValues } from "./_schemas/library-search.form-schema";

const TopLevelMediaItem = z.looseObject({
  type: TopLevelMediaItemType,
});

function isTopLevelMediaItem(
  item: unknown,
): item is { type: TopLevelMediaItemType } {
  return TopLevelMediaItem.safeParse(item).success;
}

interface LibraryPageProps {
  items: Pick<
    MediaItem,
    | "id"
    | "posterPath"
    | "title"
    | "type"
    | "year"
    | "primaryExternalId"
    | "state"
  >[];
  totalItems: number;
  endCursor: string | null;
  hasNextPage: boolean;
  /** Whether the reader may retry, reset and delete items. */
  canManageItems: boolean;
}

const defaultFormValues = {
  search: "",
  type: "all",
  state: "all",
  sort: "title",
} as const satisfies LibrarySearchFormValues;

/**
 * Library route listing the user's media items, with search, type and state
 * filters, in the order of choice. Many can be selected to retry, reset or
 * delete them.
 */
export function LibraryPage({
  items,
  totalItems,
  endCursor,
  hasNextPage,
  canManageItems,
}: LibraryPageProps) {
  const formRef = useRef<HTMLFormElement>(null);

  // Cursor for the page after the last one loaded; reset whenever a new search completes
  const nextPageRef = useRef({ endCursor, hasNextPage });
  const [searchCount, setSearchCount] = useState(0);

  const { action, form, handleSubmitWithAction } = useHookFormAction(
    searchLibrary,
    zodResolver(LibrarySearchForm),
    {
      actionProps: {
        onSuccess({ data }) {
          nextPageRef.current = {
            endCursor: data.endCursor,
            hasNextPage: data.hasNextPage,
          };

          setSearchCount((count) => count + 1);
        },
      },
      formProps: {
        disabled: totalItems === 0,
        defaultValues: defaultFormValues,
        progressive: true,
      },
    },
  );

  // The last submitted filters, not any unsubmitted edits in the form
  const lastSearch = action.isIdle ? defaultFormValues : action.input;
  const totalCount = action.result.data?.totalCount ?? totalItems;
  const isLibraryEmpty =
    totalCount === 0 &&
    !lastSearch.search &&
    lastSearch.type === "all" &&
    lastSearch.state === "all";

  const fetchNextPage = async () => {
    const nextPage = nextPageRef.current;

    if (!nextPage.hasNextPage || !nextPage.endCursor) {
      return new Map<string, never>();
    }

    const result = await searchLibrary({
      ...lastSearch,
      after: nextPage.endCursor,
    });

    if (!result.data) {
      toast.error("Failed to load more items");

      return new Map<string, never>();
    }

    // Ignore pages that resolve after a new search has replaced the results
    if (nextPageRef.current === nextPage) {
      nextPageRef.current = {
        endCursor: result.data.endCursor,
        hasNextPage: result.data.hasNextPage,
      };
    }

    return new Map(
      result.data.items
        .filter((item) => isTopLevelMediaItem(item))
        .map((item) => [item.id, item]),
    );
  };

  const lastSubmittedSearchRef = useRef(form.formState.defaultValues?.search);

  const submitForm = () => {
    lastSubmittedSearchRef.current = form.getValues("search");

    formRef.current?.requestSubmit();
  };

  const results = (action.result.data?.items ?? items).filter((item) =>
    isTopLevelMediaItem(item),
  );

  const initialResultsMap = new Map(results.map((item) => [item.id, item]));

  return (
    <PageShell
      className="
        relative z-10 flex min-h-screen flex-col overflow-x-hidden
        bg-transparent
      "
    >
      <CardSelectionProvider scope={searchCount}>
        <div className="relative z-10 mx-auto flex w-full max-w-600 flex-col gap-8">
          <FormProvider {...form}>
            <form
              ref={formRef}
              onSubmit={(event) => {
                void handleSubmitWithAction(event);
              }}
            >
              <header
                className="
                  flex flex-col justify-between gap-6 pt-32
                  md:pt-0
                  lg:flex-row lg:items-end
                "
              >
                <div className="space-y-2">
                  <h1
                    className="
                      font-serif text-5xl font-medium tracking-tight
                      text-white/90
                      md:text-7xl
                    "
                  >
                    Library
                  </h1>
                  <div className="flex items-center gap-2 text-zinc-400">
                    <span className="font-mono text-xs tracking-widest uppercase">
                      Index
                    </span>
                    <span className="h-px w-8 bg-zinc-800" />
                    <span className="font-mono text-sm text-primary">
                      {itemCountLabel(totalCount)}
                    </span>
                  </div>
                </div>
                <LibrarySearchInputs
                  submitForm={submitForm}
                  lastSubmittedSearchRef={lastSubmittedSearchRef}
                  isSelectable={canManageItems}
                />
              </header>
            </form>
          </FormProvider>
          {results.length > 0 ? (
            <ItemGrid>
              <InfiniteItemGrid
                key={searchCount}
                fetchPage={fetchNextPage}
                initialData={initialResultsMap}
                totalItems={totalCount}
                noItemsFoundMessage="Your library is empty"
                getItemHref={(item) =>
                  `/details/media/${item.type}/${item.primaryExternalId}`
                }
                isSelectable={canManageItems}
                isAnimated
              />
            </ItemGrid>
          ) : (
            <div
              className="
                flex min-h-[50vh] flex-1 flex-col items-center justify-center
                space-y-4 text-center
              "
            >
              {isLibraryEmpty ? (
                <LibraryMessage
                  icon={Book}
                  title="Your library is empty"
                  description={
                    "You haven't added any items to your library yet.\nStart by adding your favourite movies and shows."
                  }
                  button={
                    <Button
                      variant="outline"
                      className="
                        border-white/10
                        hover:bg-white/5
                      "
                      type="button"
                    >
                      <Link href="/explore">Add items to library</Link>
                    </Button>
                  }
                />
              ) : (
                <LibraryMessage
                  icon={Search}
                  title="No items found"
                  description={
                    "We couldn't find anything matching your search.\nTry adjusting the filters or search term."
                  }
                  button={
                    <Button
                      variant="outline"
                      className="
                        border-white/10
                        hover:bg-white/5
                      "
                      type="button"
                      onClick={() => {
                        // Reset the form values and re-submit
                        form.reset();
                        submitForm();
                      }}
                    >
                      Clear all filters
                    </Button>
                  }
                />
              )}
            </div>
          )}
        </div>
        {canManageItems && (
          <LibrarySelectionBar search={lastSearch} onItemsChange={submitForm} />
        )}
      </CardSelectionProvider>
    </PageShell>
  );
}
