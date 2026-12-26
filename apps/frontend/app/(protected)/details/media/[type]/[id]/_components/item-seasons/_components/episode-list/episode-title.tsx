import { cn } from "cn";
import Link from "next/link";

import { isPlainClick } from "../../_utilities/is-plain-click.ts";

import type { LinkProps } from "next/link";

interface EpisodeTitleProps {
  number: number;
  title: string;
  /** The show's page with the episode open, or without it when it's open already. */
  href: LinkProps<`/details/media/show/${string}`>["href"];
  isOpen: boolean;
  onToggle: () => void;
}

/** An episode's number and title. It opens the episode, as does the whole row it's in, and closes it again. */
export function EpisodeTitle({
  number,
  title,
  href,
  isOpen,
  onToggle,
}: EpisodeTitleProps) {
  return (
    <h3
      data-part="title"
      className={cn(
        "text-foreground",
        isOpen
          ? `
            text-2xl/tight font-black tracking-tight
            @3xl/details:text-3xl/tight
          `
          : "text-base/tight font-semibold",
      )}
    >
      <Link
        href={href}
        // The episode opens on this page, so there's nothing to load ahead or to show the progress of
        prefetch={false}
        data-prevent-progress
        aria-expanded={isOpen}
        className={cn(
          "outline-none",
          isOpen
            ? `
              rounded-sm
              focus-visible:ring-2 focus-visible:ring-primary
            `
            : `
              after:absolute after:inset-0 after:rounded-2xl
              focus-visible:after:ring-2 focus-visible:after:ring-primary
            `,
        )}
        onClick={(event) => {
          if (isPlainClick(event)) {
            event.preventDefault();
            onToggle();
          }
        }}
      >
        <span
          className="
            mr-[0.45em] font-mono text-[0.875em] font-normal tracking-[-0.08em]
            text-muted-foreground
          "
        >
          {number}.
        </span>
        {title}
      </Link>
    </h3>
  );
}
