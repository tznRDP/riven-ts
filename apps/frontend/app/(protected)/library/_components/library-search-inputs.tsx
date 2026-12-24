import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";

import { cn } from "cn";
import { startCase } from "es-toolkit";
import { ListChecks, Search } from "lucide-react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { useDebounce } from "react-use";

import { Button } from "#components/_ui/button.tsx";
import { Input } from "#components/_ui/input.tsx";
import {
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Select,
} from "#components/_ui/select.tsx";
import { useCardSelection } from "#components/providers/card-selection-provider.tsx";

import { librarySorts } from "../_schemas/library-search.form-schema";

import type { LibrarySearchFormValues } from "../_schemas/library-search.form-schema";
import type { RefObject } from "react";

interface LibrarySearchInputsProps {
  lastSubmittedSearchRef: RefObject<string | undefined>;
  submitForm: () => void;
  /**
   * Adds a Select button, to select items with a click. Requires a
   * `CardSelectionProvider` ancestor.
   */
  isSelectable: boolean;
}

const sortLabels = {
  title: "Title A–Z",
  recently_added: "Recently added",
  release_date: "Release date",
} as const satisfies Record<LibrarySearchFormValues["sort"], string>;

export function LibrarySearchInputs({
  submitForm,
  lastSubmittedSearchRef,
  isSelectable,
}: LibrarySearchInputsProps) {
  const selection = useCardSelection();
  const { control, register, setValue } =
    useFormContext<LibrarySearchFormValues>();
  const { defaultValues, disabled } = useFormState<LibrarySearchFormValues>();
  const search = useWatch({ control, name: "search" });

  const [, cancelDebouncedSearch] = useDebounce(
    () => {
      if (search === lastSubmittedSearchRef.current) {
        return;
      }

      submitForm();
    },
    300,
    [search],
  );

  const handleFilterChange = () => {
    // Filter changes submit immediately, which already includes the latest search term
    cancelDebouncedSearch();
    submitForm();
  };

  return (
    <div
      className="
        flex flex-wrap items-center gap-2 rounded-2xl border border-white/5
        bg-zinc-900/40 p-2 shadow-2xl backdrop-blur-md
        md:gap-3
        xl:flex-nowrap
      "
    >
      <div
        className="
          group relative flex grow basis-full
          xl:basis-auto
        "
      >
        <Search
          className="
            absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500
            transition-colors
            group-focus-within:text-white
          "
        />
        <Input
          {...register("search")}
          placeholder="Search..."
          className="
            h-10 rounded-xl border-transparent bg-transparent pl-9
            transition-all
            placeholder:text-zinc-600
            hover:bg-white/5
            focus:bg-white/10
          "
        />
      </div>
      <div
        className="
          mx-1 hidden h-6 w-px bg-white/10
          xl:block
        "
      />
      <div
        className="
          grid w-full grid-cols-2 gap-2
          sm:flex sm:w-auto
        "
      >
        <Select
          {...register("type")}
          defaultValue={defaultValues?.type ?? ""}
          onValueChange={(value: LibrarySearchFormValues["type"]) => {
            setValue("type", value);
            handleFilterChange();
          }}
        >
          <SelectTrigger
            aria-label="Type"
            className="
              w-full space-y-0
              sm:w-30
            "
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="movies">Movies</SelectItem>
            <SelectItem value="tv">TV Shows</SelectItem>
          </SelectContent>
        </Select>
        <Select
          {...register("state")}
          defaultValue={defaultValues?.state ?? ""}
          onValueChange={(value: LibrarySearchFormValues["state"]) => {
            setValue("state", value);
            handleFilterChange();
          }}
        >
          <SelectTrigger
            aria-label="State"
            className="
              w-full space-y-0
              sm:w-45
            "
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All states</SelectItem>
            {MediaItemState.options.map((state) => (
              <SelectItem key={state} value={state}>
                {startCase(state)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          {...register("sort")}
          defaultValue={defaultValues?.sort ?? ""}
          onValueChange={(value: LibrarySearchFormValues["sort"]) => {
            setValue("sort", value);
            handleFilterChange();
          }}
        >
          <SelectTrigger
            aria-label="Sort by"
            className="
              w-full space-y-0
              sm:w-40
            "
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {librarySorts.map((sort) => (
              <SelectItem key={sort} value={sort}>
                {sortLabels[sort]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isSelectable && selection && (
          <Button
            variant="outline"
            className={cn(
              "font-normal",
              selection.isSelecting &&
                `
                  border-primary/50 text-primary
                  hover:text-primary
                  dark:border-primary/50
                `,
            )}
            aria-pressed={selection.isSelecting}
            disabled={disabled}
            onClick={
              selection.isSelecting
                ? selection.clearSelection
                : selection.startSelecting
            }
            type="button"
          >
            <ListChecks />
            Select
          </Button>
        )}
      </div>
    </div>
  );
}
