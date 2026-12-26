import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";

import { readShowAddress, toShowAddress } from "../_utilities/show-address.ts";

import type { OpenPart } from "../_utilities/show-address.ts";

/**
 * Which season and episode are open on a show's page. The address follows
 * along, so the page can be reloaded or shared as it is, and anything open in
 * the address of a link opens too.
 */
export function useOpenPart(showId: string) {
  const pathname = usePathname();
  const [open, setOpen] = useState(() => ({
    season: null,
    episode: null,
    ...readShowAddress(showId, pathname),
    /** Whether a link opened it, rather than a click on this page */
    isLinked: true,
  }));

  const followLink = useEffectEvent((address: string) => {
    // What opens here comes back as a new address a moment later, when
    // something else may be open already
    if (
      address !== globalThis.location.pathname ||
      address === toShowAddress(showId, open)
    ) {
      return;
    }

    const linked = readShowAddress(showId, address);

    if (linked) {
      setOpen({ ...linked, isLinked: true });
    }
  });

  useEffect(() => {
    followLink(pathname);
  }, [pathname]);

  return {
    open,
    openPart: (part: OpenPart) => {
      setOpen({ ...part, isLinked: false });

      // The page has everything already, so only its address changes:
      // Next.js follows it without loading anything
      globalThis.history.replaceState(null, "", toShowAddress(showId, part));
    },
  };
}
