import { cn } from "cn";
import { Film, Tv } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { getTypeStyle } from "#components/calendar/utilities/get-type-style.ts";

import type { CalendarEntry } from "#components/calendar/types.d.ts";

function buildItemPath(item: CalendarEntry) {
  switch (item.type) {
    case "movie":
    case "show": {
      return `/details/media/${item.type}/${item.primaryExternalId}` as const;
    }
    case "season": {
      return `/details/media/show/${item.primaryExternalId}/seasons/${item.number.toString()}` as const;
    }
    case "episode": {
      return `/details/media/show/${item.primaryExternalId}/seasons/${item.seasonNumber.toString()}/episodes/${item.number.toString()}` as const;
    }
  }
}

export interface EntertainmentItemProps {
  item: CalendarEntry;
  compact?: boolean;
}

/**
 * One calendar release (movie, show, season, episode or special) with its poster,
 * styled by type, with a compact variant.
 */
export function EntertainmentItem({ item, compact }: EntertainmentItemProps) {
  const { code, details, displayType, name, posterPath, state } = item;
  const style = getTypeStyle(displayType);
  const Icon = item.type === "movie" ? Film : Tv;

  return (
    <Link
      href={buildItemPath(item)}
      className={cn(
        `
          @container/entry flex overflow-hidden rounded-md border
          transition-colors
        `,
        style.item,
        state === "completed" && "opacity-60",
      )}
      title={[code ? `${name} - ${code}` : name, details]
        .filter(Boolean)
        .join("\n")}
    >
      <div
        className={cn(
          "relative shrink-0 items-center justify-center",
          compact
            ? `
              hidden w-7
              @[8rem]/entry:flex
            `
            : "flex w-10",
        )}
      >
        {posterPath ? (
          <Image
            alt=""
            src={posterPath}
            className="object-cover"
            fill
            sizes={compact ? "28px" : "40px"}
          />
        ) : (
          <Icon className={cn("size-4", style.icon)} />
        )}
      </div>
      <div
        className={cn("min-w-0 flex-1", compact ? "px-2 py-1" : "px-3 py-1.5")}
      >
        {/* Always two lines high: a long name without a code gets both, and hides the details */}
        <div className={cn("overflow-hidden", compact ? "h-7.5" : "h-9")}>
          <div
            className={cn(
              "font-semibold",
              compact ? "text-xs/3.75" : "text-sm/4.5",
              code ? "flex" : "line-clamp-2",
            )}
          >
            {code ? (
              <>
                {/* The dash goes when the name is cut off */}
                <span className="truncate">
                  {name}{" "}
                  <span
                    className="
                      hidden
                      @[12rem]/entry:inline
                    "
                  >
                    -
                  </span>
                </span>
                <span
                  className="
                    hidden shrink-0 whitespace-pre
                    @[12rem]/entry:block
                  "
                >
                  {` ${code}`}
                </span>
              </>
            ) : (
              name
            )}
          </div>
          <div
            className={cn(
              "truncate opacity-75",
              compact ? "text-[11px]/3.75" : "text-xs/4.5",
            )}
          >
            {/* Without the room for both, the name gets the first line to itself */}
            {code && (
              <span className="@[12rem]/entry:hidden">
                {code}
                {details && " · "}
              </span>
            )}
            {details}
          </div>
        </div>
      </div>
    </Link>
  );
}
