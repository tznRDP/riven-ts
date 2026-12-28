import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";

import { z } from "zod";

import type { MediaItemSort } from "#app/_types/__generated__/graphql.ts";

export const librarySorts = [
  "title",
  "recently_added",
  "release_date",
] as const satisfies MediaItemSort[];

export const LibrarySearchForm = z.object({
  search: z.string().optional(),
  type: z.enum(["movies", "tv", "all"]),
  state: z.enum([...MediaItemState.options, "all"]),
  sort: z.enum(librarySorts),
  after: z.string().optional(),
  itemsPerPage: z.int().positive().optional(),
});

export type LibrarySearchFormValues = z.infer<typeof LibrarySearchForm>;
