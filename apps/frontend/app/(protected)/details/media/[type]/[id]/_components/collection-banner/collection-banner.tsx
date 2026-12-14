import Image from "next/image";
import Link from "next/link";

interface CollectionBannerProps {
  /** The collection's TMDB ID */
  id: string;
  name: string;
  /** TMDB has none for some collections */
  backdropUrl?: string | null | undefined;
}

/**
 * A link to the collection a movie is part of, with the collection's
 * backdrop behind its name.
 */
export function CollectionBanner({
  id,
  name,
  backdropUrl,
}: CollectionBannerProps) {
  return (
    <Link
      href={`/details/collection/${id}`}
      className="
        group relative flex h-14 items-center justify-between gap-4
        overflow-hidden rounded-md border border-white/10 bg-muted px-4
      "
    >
      {backdropUrl && (
        <Image
          alt=""
          src={backdropUrl}
          className="
            object-cover opacity-60 transition-opacity
            group-hover:opacity-80
          "
          sizes="40rem"
          fill
        />
      )}
      <div
        aria-hidden
        className="
          absolute inset-0 bg-linear-to-r from-black/70 via-black/40 to-black/10
        "
      />
      <span className="relative truncate font-semibold text-white drop-shadow-md">
        {name}
      </span>
      <span
        className="
          relative shrink-0 rounded-md border border-white/20 bg-black/30 px-3
          py-1 text-xs font-medium text-white backdrop-blur-sm transition-colors
          group-hover:bg-white/15
        "
      >
        View
      </span>
    </Link>
  );
}
