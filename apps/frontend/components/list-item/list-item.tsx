"use client";

import { cn } from "cn";
import Link from "next/link";
import { useMemo } from "react";

import { Badge } from "#components/_ui/badge.tsx";
import { LinkPendingMark } from "#components/link-pending-mark/link-pending-mark.tsx";
import { ItemStateMarker } from "#components/media/item-state-marker/item-state-marker.tsx";
import { PortraitCard } from "#components/portrait-card/portrait-card.tsx";
import { useCardSelection } from "#components/providers/card-selection-provider.tsx";
import { useMediaItemState } from "#components/providers/media-item-states/media-item-states-provider.tsx";

import type { IndexerData } from "#app/_types/__generated__/graphql.ts";
import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { LinkProps } from "next/link";
import type { SetOptional } from "type-fest";

interface ListItemProps extends Pick<
  React.HTMLAttributes<HTMLDivElement>,
  "className"
> {
  /**
   * Shows a marker in the corner when the item is in the library: from its
   * own `state`, or else from a `MediaItemStatesProvider` above it.
   */
  mediaItem: SetOptional<
    Pick<IndexerData, "id" | "title" | "posterUrl" | "year" | "isRequestable">,
    "isRequestable"
  > & {
    /** People and studios are in search results too: `posterUrl` is a person's photo, or a studio's logo. */
    type: IndexerData["type"] | "person" | "company";
    /** What a person is best known as, like Actor. */
    profession?: string | null;
    state?: MediaItemState | null;
  };
  badge?: {
    text: string;
    variant: string;
  };
  isSelectable?: boolean;
  href?: LinkProps<
    | `/details/media/${string}/${string}`
    | `/details/person/${string}`
    | `/explore?${string}`
  >["href"];
}

const notRequestableBadge = {
  text: "Not requestable",
  variant: "default",
} as const satisfies ListItemProps["badge"];

/**
 * Poster card for a media item, a person or a studio, linking to its page. Can be selected
 * when inside `CardSelectionProvider`, where a click anywhere on it does so
 * while items are being selected.
 */
export function ListItem({
  className,
  badge,
  mediaItem,
  isSelectable = false,
  href,
}: ListItemProps) {
  const cardSelectionContext = useCardSelection();
  const state = useMediaItemState(mediaItem);

  // Items that can't be requested (e.g. shows without a TVDB ID) have no details page to link to
  const isRequestable = mediaItem.isRequestable !== false;
  const resolvedBadge =
    badge ?? (isRequestable ? undefined : notRequestableBadge);

  if (isSelectable && !cardSelectionContext) {
    throw new Error(
      "ListItem must be used within a CardSelectionProvider when isSelectable is true",
    );
  }

  // Normalize type for different indexers
  const normalisedType = useMemo(() => {
    if (mediaItem.type === "show") {
      return "tv";
    }

    return mediaItem.type;
  }, [mediaItem.type]);

  const subtitle = useMemo(() => {
    const parts = [];

    if ([mediaItem.type, normalisedType].includes("tv")) {
      parts.push("TV");
    } else if ([mediaItem.type, normalisedType].includes("movie")) {
      parts.push("Movie");
    } else if ([mediaItem.type, normalisedType].includes("person")) {
      parts.push(mediaItem.profession ?? "Person");
    } else if ([mediaItem.type, normalisedType].includes("company")) {
      parts.push("Studio");
    }

    if (mediaItem.year) {
      parts.push(mediaItem.year);
    }

    return parts.join(" • ") || null;
  }, [mediaItem.profession, mediaItem.type, mediaItem.year, normalisedType]);

  const containerClasses = cn(
    `
      group relative block w-full rounded-xl ring-offset-2 outline-none
      focus-visible:ring-2 focus-visible:ring-primary
    `,
    className,
  );

  function renderCardContent() {
    const badgeVariantClasses: Record<string, string> = {
      success: "bg-green-600/90 text-white border-0",
      error: "bg-red-600/90 text-white border-0",
      default: "bg-yellow-600/90 text-white border-0",
    };

    return (
      <PortraitCard
        title={mediaItem.title}
        subtitle={subtitle}
        image={mediaItem.posterUrl ?? null}
        isLogo={mediaItem.type === "company"}
        {...(isSelectable &&
          cardSelectionContext && {
            isSelectable: true,
            isSelecting: cardSelectionContext.isSelecting,
            isSelected: cardSelectionContext.selectedItems.has(mediaItem.id),
            onSelectToggle: () => {
              cardSelectionContext.toggleItemSelection(mediaItem.id);
            },
          })}
        topRight={
          resolvedBadge ? (
            <Badge
              className={cn(
                `
                  border-white/10 px-2 py-0.5 text-[10px] shadow-sm
                  backdrop-blur-md
                `,
                badgeVariantClasses[resolvedBadge.variant] ??
                  badgeVariantClasses["default"],
              )}
            >
              {resolvedBadge.text}
            </Badge>
          ) : (
            state && <ItemStateMarker state={state} />
          )
        }
      />
    );
  }

  if (href && isRequestable) {
    return (
      <Link
        href={href}
        className={containerClasses}
        {...(isSelectable &&
          cardSelectionContext?.isSelecting && {
            onClick: (event) => {
              event.preventDefault();
              cardSelectionContext.toggleItemSelection(mediaItem.id);
            },
            // Nor does it start the page's loading bar
            "data-prevent-progress": "true",
          })}
      >
        {renderCardContent()}
        {/* Everything a studio made shows on Explore, where its card is too */}
        {mediaItem.type === "company" && <LinkPendingMark />}
      </Link>
    );
  }

  return (
    <div aria-disabled="true" tabIndex={-1} className={containerClasses}>
      {renderCardContent()}
    </div>
  );
}
