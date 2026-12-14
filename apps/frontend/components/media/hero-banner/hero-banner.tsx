"use client";

import { cn } from "cn";
import { Play, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { Button } from "#components/_ui/button.tsx";

import type { ItemImage, Trailer } from "#app/_types/__generated__/graphql.ts";

export interface HeroBannerProps {
  /** A new backdrop fades in over the one before it */
  backdropUrl: string | null | undefined;
  logo: ItemImage | null;
  trailer: Trailer | null | undefined;
}

interface BackdropLayer {
  /** Counts up with each change, so a backdrop that comes round again fades in as a new layer */
  key: number;
  url: string;
}

/**
 * The backdrop a banner opens with, and the ones it changes to after it. The
 * first is the banner's own background, as it always was. Each later one is a
 * layer that fades in over the one before it, which stays underneath until
 * the next change.
 */
function useBackdrops(url: string | null | undefined) {
  const [backdrops, setBackdrops] = useState<{
    first: string | null | undefined;
    layers: BackdropLayer[];
  }>({ first: url, layers: [] });
  const { first, layers } = backdrops;
  const top = layers.at(-1);

  if (url && url !== (top?.url ?? first)) {
    setBackdrops({
      first,
      layers: [...layers.slice(-1), { key: (top?.key ?? 0) + 1, url }],
    });
  }

  return backdrops;
}

/**
 * Details-page hero with a backdrop and logo that can play the YouTube trailer
 * inline. A new backdrop fades in over the one before it. Renders nothing
 * without a backdrop or trailer.
 */
export function HeroBanner({ backdropUrl, logo, trailer }: HeroBannerProps) {
  const [isTrailerVisible, setIsTrailerVisible] = useState(false);
  const backdrops = useBackdrops(backdropUrl);
  const showTrailer = trailer && isTrailerVisible;

  if (!backdropUrl && !trailer) {
    return null;
  }

  return (
    <div
      className="
        px-2
        md:px-4
      "
    >
      <div
        className={cn(
          `
            relative mb-6 flex h-[40vh] max-h-150 min-h-87.5 items-end
            justify-between overflow-hidden rounded-3xl bg-cover bg-center
            shadow-2xl transition-all duration-500
            md:mb-10
          `,
          !showTrailer &&
            `
              p-6
              md:p-12
            `,
        )}
        data-slot="hero-banner"
        style={{
          backgroundImage:
            backdropUrl && backdrops.first
              ? `url('${backdrops.first}')`
              : undefined,
        }}
      >
        {backdropUrl &&
          backdrops.layers.map((layer) => (
            <div
              key={layer.key}
              data-slot="hero-banner-backdrop"
              className="
                absolute inset-0 bg-cover bg-center transition-opacity
                duration-1000 ease-in-out
                starting:opacity-0
              "
              style={{ backgroundImage: `url('${layer.url}')` }}
            />
          ))}
        <div
          className="
            absolute inset-0 bg-linear-to-t from-black/90 via-black/40
            to-transparent
          "
        />
        <div
          className="
            pointer-events-none absolute inset-0 rounded-2xl border
            border-border/10
          "
        />
        {showTrailer ? (
          <>
            <iframe
              className="absolute inset-0 size-full"
              src={`https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1&controls=1&mute=0&rel=0&modestbranding=1&playsinline=1`}
              title="Trailer"
              allow="autoplay; encrypted-media"
              allowFullScreen
              // oxlint-disable-next-line react/iframe-missing-sandbox
              sandbox="allow-scripts allow-same-origin"
            />
            <Button
              aria-label="Close trailer"
              variant="ghost"
              size="icon"
              className="
                absolute top-4 right-4 z-20 bg-background/60 text-foreground
                hover:bg-background/80
              "
              onClick={() => {
                setIsTrailerVisible(false);
              }}
              type="button"
            >
              <X className="size-6" />
            </Button>
          </>
        ) : (
          <div className="z-10 flex w-full justify-between">
            <div
              className="
                max-h-16 max-w-[60%] drop-shadow-2xl
                md:max-h-28
                lg:max-h-36
              "
              style={{ aspectRatio: logo?.aspectRatio }}
            >
              {logo && (
                <Image
                  alt="Logo"
                  src={logo.url}
                  height={logo.height}
                  width={logo.width}
                  loading="eager"
                />
              )}
            </div>

            <div
              className="
                flex items-end gap-2
                md:gap-4
              "
            >
              {trailer && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="
                    border border-white/10 bg-white/10 px-6 text-sm font-bold
                    text-white shadow-lg backdrop-blur-md transition-all
                    hover:scale-105 hover:bg-white/20
                  "
                  onClick={() => {
                    setIsTrailerVisible(true);
                  }}
                  type="button"
                >
                  <Play size={14} className="mr-2 fill-current" />
                  Trailer
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
