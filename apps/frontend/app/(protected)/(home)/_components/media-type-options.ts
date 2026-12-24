import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";

/** Switches a section between movies and shows. */
export const mediaTypeOptions = [
  {
    label: "Movies",
    value: "movie",
  },
  {
    label: "Shows",
    value: "show",
  },
] as const satisfies readonly ToggleOption<TopLevelMediaItemType>[];
