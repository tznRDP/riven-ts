import Link from "next/link";

import { Button } from "#components/_ui/button.tsx";

import type { Route } from "next";

interface ViewAllLinkProps {
  href: Route;
  /** What it opens all of, for when that's read out on its own. It has to have the button's own words in it. */
  label?: string;
}

/** The button beside a row's title that opens everything in the row. */
export function ViewAllLink({ href, label }: ViewAllLinkProps) {
  return (
    <Button
      asChild
      className="
        h-9 w-24 rounded-xl border border-white/10 bg-black/20 text-xs font-bold
        text-muted-foreground shadow-inner backdrop-blur-md transition-all
        hover:bg-black/40 hover:text-foreground
      "
      variant="ghost"
      type="button"
    >
      <Link href={href} aria-label={label}>
        View All
      </Link>
    </Button>
  );
}
