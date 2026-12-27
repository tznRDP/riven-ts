import Link from "next/link";

import { LinkPendingMark } from "#components/link-pending-mark/link-pending-mark.tsx";

import type { ComponentProps } from "react";

/**
 * A link to something else on Explore. The page stays the same, so what's on it
 * is dimmed until the rest is ready, like when switching tabs.
 */
export function ExploreLink({
  children,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <LinkPendingMark />
    </Link>
  );
}
