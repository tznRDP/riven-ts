import Image from "next/image";

import { toExploreAddress } from "../_utilities/explore-view.ts";
import { ExploreLink } from "./explore-link.tsx";

import type { TmdbStudio } from "#app/_types/__generated__/graphql.ts";

type StudioCardProps = Pick<TmdbStudio, "id" | "name" | "logoUrl">;

/** Links to everything from a studio, with its logo, or its name when TMDB has no logo. */
export function StudioCard({ id, name, logoUrl }: StudioCardProps) {
  return (
    <ExploreLink
      href={toExploreAddress({ studio: id })}
      className="
        group relative flex aspect-video w-full items-center justify-center
        overflow-hidden rounded-xl bg-linear-to-br from-zinc-800 to-zinc-900 p-4
        text-center shadow-sm ring-1 ring-border transition-all duration-500
        outline-none
        hover:shadow-2xl hover:shadow-black/50 hover:ring-primary/30
        focus-visible:ring-2 focus-visible:ring-primary
      "
    >
      {logoUrl ? (
        <Image
          alt={name}
          src={logoUrl}
          className="
            object-contain p-6 opacity-85 transition-all duration-500
            group-hover:scale-105 group-hover:opacity-100
            md:p-8
          "
          loading="lazy"
          sizes="(max-width: 768px) 50vw, 20rem"
          fill
        />
      ) : (
        <span className="text-lg font-bold text-balance text-white/85">
          {name}
        </span>
      )}
    </ExploreLink>
  );
}
