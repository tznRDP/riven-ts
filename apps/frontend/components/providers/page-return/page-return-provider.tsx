"use client";

import { createContext, use, useEffect, useRef } from "react";

import type { PropsWithChildren, RefObject } from "react";

const PageReturnContext = createContext<RefObject<boolean>>({ current: false });

/**
 * Hook to tell whether the viewer went back (or forward) to the page, which is
 * at the place where they left it. Anything that scrolls to itself as it opens
 * shouldn't then. Holds until they do something on the page.
 */
export function useIsReturning() {
  return use(PageReturnContext);
}

/**
 * Hook to tell whether something is still the way it was when the viewer left
 * the page and came back. Next.js keeps the last few pages, but runs the effects
 * on them again, also for a link to one, which starts over.
 */
export function useIsKept() {
  const isReturning = useIsReturning();
  const wasShown = useRef(false);
  const isKept = useRef(false);

  useEffect(() => {
    isKept.current = wasShown.current && isReturning.current;
    wasShown.current = true;
  }, [isReturning]);

  return isKept;
}

interface PageReturnProviderProps {
  isReturning: RefObject<boolean>;
}

/** Provider component that tells everything on a page whether the viewer went back to it */
export function PageReturnProvider({
  children,
  isReturning,
}: PropsWithChildren<PageReturnProviderProps>) {
  return <PageReturnContext value={isReturning}>{children}</PageReturnContext>;
}
