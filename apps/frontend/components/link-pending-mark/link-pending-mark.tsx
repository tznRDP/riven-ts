"use client";

import { useLinkStatus } from "next/link";

/**
 * Goes in a link, to mark the page with `data-pending` for as long as the link
 * is on its way. That's for a link that only changes what the page it's on
 * shows, as the loading bar at the top doesn't show for those.
 */
export function LinkPendingMark() {
  const { pending: isPending } = useLinkStatus();

  return isPending ? <span data-pending="" hidden /> : null;
}
