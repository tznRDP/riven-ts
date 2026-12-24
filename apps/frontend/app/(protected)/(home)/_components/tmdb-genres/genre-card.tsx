import Image from "next/image";
import Link from "next/link";

import type { LinkProps } from "next/link";

export interface GenreCardProps {
  name: string;
  /** From one of the genre's biggest titles. TMDB may have none. */
  backdropUrl?: string | null | undefined;
  href: LinkProps<`/lists/genres/${string}/${string}`>["href"];
}

/** Links to a genre, with its name over a picture from it. */
export function GenreCard({ name, backdropUrl, href }: GenreCardProps) {
  return (
    <Link
      href={href}
      className="
        group relative block aspect-video w-full overflow-hidden rounded-xl
        bg-card shadow-sm ring-1 ring-border transition-all duration-500
        outline-none
        hover:shadow-2xl hover:shadow-black/50 hover:ring-primary/30
        focus-visible:ring-2 focus-visible:ring-primary
      "
    >
      {backdropUrl && (
        <Image
          alt=""
          src={backdropUrl}
          className="
            object-cover transition-transform duration-700 ease-out
            will-change-transform
            group-hover:scale-110
          "
          loading="lazy"
          sizes="16rem"
          fill
        />
      )}
      <div
        aria-hidden
        className="
          absolute inset-0 bg-linear-to-t from-black/90 via-black/50
          to-transparent
        "
      />
      <span
        className="
          absolute inset-x-0 bottom-0 p-4 leading-tight font-bold text-white
          drop-shadow-md transition-transform duration-300
          group-hover:-translate-y-1
        "
      >
        {name}
      </span>
    </Link>
  );
}
