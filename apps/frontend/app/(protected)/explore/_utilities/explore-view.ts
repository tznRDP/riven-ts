import { z } from "zod";

import { lenient } from "../../_utilities/lenient.ts";
import { TitleType } from "../../_utilities/title-types.ts";
import { ThemeName } from "./themes.ts";

import type { Route } from "next";

/** What the tabs on Explore switch between. */
const ExploreTab = z.enum([...TitleType.options, "person", "studio"]);

export type ExploreTab = z.infer<typeof ExploreTab>;

/** Whether a tab is about movies and shows, rather than about who made them. */
export const isTitleTab = (tab: ExploreTab): tab is TitleType =>
  TitleType.safeParse(tab).success;

/** What Explore's address says. Anything it doesn't know counts as left out. */
export const ExploreAddress = z.object({
  /** What's searched for. */
  query: lenient(z.string().trim(), ""),
  type: lenient(ExploreTab, "all"),
  /** The theme to show everything of. */
  pick: lenient(ThemeName.nullable(), null),
  /** The TMDB ID of the studio to show everything from. */
  studio: lenient(z.string().regex(/^\d+$/u).nullable(), null),
  /** How many sets of picks to go on from today's. */
  set: lenient(z.coerce.number().int().nonnegative(), 0),
});

export type ExploreAddress = z.infer<typeof ExploreAddress>;

/** The address of something on Explore. What it opens with is left out. */
export function toExploreAddress({
  query,
  type = "all",
  pick,
  studio,
  set = 0,
}: Partial<ExploreAddress>) {
  const params = new URLSearchParams({
    ...(query && { query }),
    ...(type !== "all" && { type }),
    ...(pick && { pick }),
    ...(studio && { studio }),
    ...(set > 0 && { set: set.toString() }),
  }).toString();

  return (params ? `/explore?${params}` : "/explore") as Route;
}

/**
 * The address a tab leads to. A search goes along to every tab. The titles of a
 * theme or a studio only have movies and shows to choose between, so the other
 * tabs lead away from them.
 */
export const toTabAddress = (
  { query, type: _type, ...titles }: ExploreAddress,
  type: ExploreTab,
) => toExploreAddress({ query, type, ...(isTitleTab(type) && titles) });

/** What Explore shows. */
export type ExploreView =
  | { kind: "search"; query: string; type: ExploreTab }
  | { kind: "people" }
  | { kind: "studios" }
  | { kind: "studio"; id: string; type: TitleType }
  | { kind: "theme"; name: ThemeName; type: TitleType }
  | { kind: "picks"; type: TitleType; set: number };

/** What an address shows: a search goes before anything else in it. */
export function toExploreView(searchParams: unknown): ExploreView {
  const { query, type, pick, studio, set } = ExploreAddress.parse(searchParams);

  if (query) {
    return { kind: "search", query, type };
  }

  if (!isTitleTab(type)) {
    return { kind: type === "person" ? "people" : "studios" };
  }

  if (studio) {
    return { kind: "studio", id: studio, type };
  }

  return pick
    ? { kind: "theme", name: pick, type }
    : { kind: "picks", type, set };
}
