import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";

import type { LibrarySearchFormValues } from "../_schemas/library-search.form-schema.ts";
import type { MediaItemType } from "@repo/util-plugin-sdk/dto/enums/media-item-type.enum";

const mediaItemTypes = {
  all: ["movie", "show"],
  movies: ["movie"],
  tv: ["show"],
} as const satisfies Record<LibrarySearchFormValues["type"], MediaItemType[]>;

/** What to ask Riven for, to get the items that match a search. */
export const toLibraryFilter = ({
  search,
  type,
  state,
}: Pick<LibrarySearchFormValues, "search" | "type" | "state">) => ({
  search: search ?? null,
  type: [...mediaItemTypes[type]],
  state: state === "all" ? [...MediaItemState.options] : [state],
});
