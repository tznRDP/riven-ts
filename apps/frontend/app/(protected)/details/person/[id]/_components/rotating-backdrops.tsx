"use client";

import Image from "next/image";

import { useRotatingIndex } from "#app/(protected)/_hooks/use-rotating-index.ts";
import { BackdropBackground } from "#components/media/backdrop-background/backdrop-background.tsx";
import { HeroBanner } from "#components/media/hero-banner/hero-banner.tsx";

import type { ReactNode } from "react";

interface RotatingBackdropsProps {
  /** The backdrops, in the order to show them */
  backdrops: readonly string[];
  /** What goes under the banner */
  children: ReactNode;
}

/**
 * A page whose banner and blurred background go through its backdrops one at
 * a time, a few seconds each. The next one fades in once it has loaded.
 */
export function RotatingBackdrops({
  backdrops,
  children,
}: RotatingBackdropsProps) {
  const backdropUrl = backdrops[useRotatingIndex(backdrops)] ?? null;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      {backdropUrl && (
        <BackdropBackground
          image={
            <Image
              // A new image, so each backdrop fades in like the first
              key={backdropUrl}
              alt=""
              className="
                size-full object-cover opacity-30 blur-3xl transition-opacity
                duration-1000 ease-[easeOutCubic]
                starting:opacity-0
              "
              src={backdropUrl}
              loading="lazy"
              fill
            />
          }
        />
      )}

      <div className="z-10 mx-auto flex size-full max-w-600 flex-col">
        <HeroBanner backdropUrl={backdropUrl} logo={null} trailer={null} />
        {children}
      </div>
    </div>
  );
}
