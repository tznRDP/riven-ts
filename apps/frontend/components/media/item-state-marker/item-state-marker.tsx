import { cn } from "cn";
import { startCase } from "es-toolkit";
import {
  CalendarClock,
  Check,
  Clock,
  Download,
  Minus,
  Pause,
  X,
} from "lucide-react";

import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { LucideIcon } from "lucide-react";

const markers = {
  completed: { icon: Check, className: "bg-emerald-600" },
  partially_completed: { icon: Minus, className: "bg-teal-600" },
  downloaded: { icon: Download, className: "bg-sky-600" },
  scraped: { icon: Clock, className: "bg-sky-600" },
  indexed: { icon: Clock, className: "bg-blue-600" },
  unreleased: { icon: CalendarClock, className: "bg-slate-500" },
  paused: { icon: Pause, className: "bg-slate-500" },
  failed: { icon: X, className: "bg-red-600" },
} as const satisfies Record<
  MediaItemState,
  { icon: LucideIcon; className: string }
>;

export interface ItemStateMarkerProps {
  state: MediaItemState;
  className?: string;
}

/**
 * Small round icon for a poster's corner, showing a requested item's state at
 * a glance: a tick once it's completed, a dash when partly completed. The
 * state's name shows on hover, and is read out by screen readers.
 */
export function ItemStateMarker({ state, className }: ItemStateMarkerProps) {
  const { icon: Icon, className: colour } = markers[state];
  const label = startCase(state);

  return (
    <span
      title={label}
      className={cn(
        `
          flex size-6 items-center justify-center rounded-full text-white
          shadow-md ring-2 ring-black/20
        `,
        colour,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={3} />
      <span className="sr-only">{label}</span>
    </span>
  );
}
