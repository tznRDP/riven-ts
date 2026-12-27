import type {
  TmdbPersonSummary,
  TmdbStudio,
} from "#app/_types/__generated__/graphql.ts";
import type { ListItem } from "#components/list-item/list-item.tsx";
import type { ComponentProps } from "react";

/** A movie, a show, a person or a studio, as the cards on Explore take them. */
export type ExploreItem = ComponentProps<typeof ListItem>["mediaItem"];

export const toPersonItem = ({
  id,
  name,
  profileUrl,
  profession,
}: Pick<
  TmdbPersonSummary,
  "id" | "name" | "profileUrl" | "profession"
>): ExploreItem => ({
  id,
  type: "person",
  title: name,
  posterUrl: profileUrl ?? null,
  profession: profession ?? null,
});

export const toStudioItem = ({
  id,
  name,
  logoUrl,
}: Pick<TmdbStudio, "id" | "name" | "logoUrl">): ExploreItem => ({
  id,
  type: "company",
  title: name,
  posterUrl: logoUrl ?? null,
});
