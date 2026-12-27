"use client";

import { cn } from "cn";
import { Dices } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";

import { Button } from "#components/_ui/button.tsx";
import { Dialog, DialogContent, DialogTitle } from "#components/_ui/dialog.tsx";
import { Skeleton } from "#components/_ui/skeleton.tsx";
import { ItemStateMarker } from "#components/media/item-state-marker/item-state-marker.tsx";
import {
  MediaItemStatesProvider,
  useMediaItemState,
} from "#components/providers/media-item-states/media-item-states-provider.tsx";

import { useSurprises } from "../_hooks/use-surprises.ts";
import { ViewDetailsButton } from "./view-details-button.tsx";

import type { TitleType } from "../../_utilities/title-types.ts";
import type { ComponentProps } from "react";

function StateMarker({
  title,
}: {
  title: Parameters<typeof useMediaItemState>[0];
}) {
  const state = useMediaItemState(title);

  return (
    state && (
      <div className="absolute top-3 right-3 z-10">
        <ItemStateMarker state={state} />
      </div>
    )
  );
}

function SurpriseButton({
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "variant">) {
  return (
    <Button variant="outline" {...props} type="button">
      <Dices className="text-primary" aria-hidden />
      {children}
    </Button>
  );
}

/**
 * A button that comes up with a random movie or show, in a window with another
 * one just a click away.
 */
export function SurpriseMe({ type }: { type: TitleType }) {
  const [isOpen, setIsOpen] = useState(false);
  const { titles, index, status, surprise, stop } = useSurprises(type);
  const title = status === "landed" ? titles[index] : undefined;
  const facts = title && [
    title.type === "show" ? "TV" : "Movie",
    title.year,
    title.genres.map(({ name }) => name).join(", "),
  ];

  // The page is kept for the way back to it, but not with its window open
  useLayoutEffect(
    () => () => {
      setIsOpen(false);
    },
    [],
  );

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNowOpen) => {
        setIsOpen(isNowOpen);

        if (!isNowOpen) {
          stop();
        }
      }}
    >
      <SurpriseButton
        onClick={() => {
          setIsOpen(true);

          void surprise();
        }}
      >
        Surprise me
      </SurpriseButton>
      <DialogContent
        aria-describedby={undefined}
        className="
          max-h-[calc(100dvh-2rem)] grid-cols-1 gap-6 overflow-y-auto p-6
          sm:max-w-2xl sm:grid-cols-[auto_1fr]
        "
      >
        <DialogTitle className="sr-only">Surprise me</DialogTitle>
        <div
          className="
            relative aspect-2/3 w-44 justify-self-center overflow-hidden
            rounded-xl bg-card ring-1 ring-border
            sm:w-56
          "
        >
          {status === "loading" && (
            <Skeleton className="absolute inset-0 rounded-none" />
          )}
          {/* All of them at once, so they're there by the time it goes through them */}
          {titles.map(({ id, type: titleType, posterUrl }, titleIndex) => (
            <Image
              key={`${titleType}:${id}`}
              alt=""
              src={posterUrl ?? ""}
              className={cn(
                "object-cover",
                (titleIndex !== index || status === "loading") && "opacity-0",
              )}
              loading="eager"
              sizes="14rem"
              fill
            />
          ))}
          {title && (
            <MediaItemStatesProvider items={titles}>
              <StateMarker title={title} />
            </MediaItemStatesProvider>
          )}
        </div>
        <div
          className="
            flex min-h-80 min-w-0 flex-col gap-3
            sm:min-h-84
          "
        >
          <div aria-live="polite" className="flex flex-col gap-3 pr-8">
            {title && (
              <div
                key={`${title.type}:${title.id}`}
                className="
                  flex animate-in flex-col gap-3 duration-300 fade-in-0
                "
              >
                <h3
                  className="
                    font-serif text-3xl/tight font-medium text-balance
                    text-white/90
                  "
                >
                  {title.title}
                </h3>
                <p className="text-muted-foreground">
                  {facts?.filter(Boolean).join(" • ")}
                </p>
                <p className="line-clamp-5 text-base/relaxed text-zinc-300">
                  {title.overview}
                </p>
              </div>
            )}
            {status === "failed" && (
              <p className="text-base/relaxed text-zinc-300">
                TMDB didn&apos;t come up with anything just now.
              </p>
            )}
          </div>
          <div className="mt-auto flex flex-wrap gap-2 pt-3">
            {title ? (
              <ViewDetailsButton asChild>
                <Link
                  href={`/details/media/${title.type}/${title.id}`}
                  onClick={() => {
                    setIsOpen(false);
                  }}
                >
                  View Details
                </Link>
              </ViewDetailsButton>
            ) : (
              // Keeps its place, so the button beside it doesn't move
              status !== "failed" && (
                <ViewDetailsButton type="button" disabled>
                  View Details
                </ViewDetailsButton>
              )
            )}
            <SurpriseButton
              disabled={status === "loading"}
              onClick={() => {
                void surprise();
              }}
            >
              {status === "failed" ? "Try again" : "Another one"}
            </SurpriseButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
