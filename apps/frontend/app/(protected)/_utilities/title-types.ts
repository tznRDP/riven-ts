import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

import { z } from "zod";

import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";

/** What a list of titles can hold: movies, shows, or both taking turns. */
export const TitleType = z.enum(["all", ...TopLevelMediaItemType.options]);

export type TitleType = z.infer<typeof TitleType>;

/** Switches a list between all titles, movies and shows. */
export const titleTypeOptions = [
  { label: "All", value: "all" },
  { label: "Movies", value: "movie" },
  { label: "Shows", value: "show" },
] as const satisfies readonly ToggleOption<TitleType>[];

/** Keeps what's there for the movies, for the shows, or for both. */
export const onlyFor = <T>(
  type: TitleType,
  { movie, show }: Partial<Record<TopLevelMediaItemType, T>>,
): Partial<Record<TopLevelMediaItemType, T>> => ({
  ...(movie !== undefined && type !== "show" && { movie }),
  ...(show !== undefined && type !== "movie" && { show }),
});
