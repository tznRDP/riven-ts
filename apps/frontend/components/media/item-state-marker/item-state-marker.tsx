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

// "Coloured": each state in its StatusBadge colours, see-through like the
// badge. "Dark glass" (`poster-glass:`): dark like the selection checkbox,
// with the icon in the state's colour.
const markers = {
  completed: {
    icon: Check,
    className: `
      border-emerald-300/40 bg-emerald-600/80 text-emerald-50
      poster-glass:text-emerald-400
    `,
  },
  partially_completed: {
    icon: Minus,
    className: `
      border-teal-300/40 bg-teal-600/80 text-teal-50
      poster-glass:text-teal-300
    `,
  },
  downloaded: {
    icon: Download,
    className: `
      border-white/20 bg-secondary/80 text-secondary-foreground
      poster-glass:text-zinc-200
    `,
  },
  scraped: {
    icon: Clock,
    className: `
      border-sky-300/40 bg-sky-600/80 text-sky-50
      poster-glass:text-sky-400
    `,
  },
  indexed: {
    icon: Clock,
    className: `
      border-blue-300/40 bg-blue-600/80 text-blue-50
      poster-glass:text-blue-400
    `,
  },
  unreleased: {
    icon: CalendarClock,
    className: `
      border-slate-300/40 bg-slate-500/80 text-slate-50
      poster-glass:text-slate-300
    `,
  },
  paused: {
    icon: Pause,
    className: `
      border-slate-300/40 bg-slate-500/80 text-slate-50
      poster-glass:text-slate-300
    `,
  },
  failed: {
    icon: X,
    className: `
      border-red-300/40 bg-red-600/80 text-red-50
      poster-glass:text-red-400
    `,
  },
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
 * a glance: a tick once it's completed, a dash when partly completed. Shaped
 * like the poster's selection checkbox, in the look picked in the theme menu:
 * coloured like the state's `StatusBadge`, or dark glass. The state's name
 * shows on hover, and is read out by screen readers.
 */
export function ItemStateMarker({ state, className }: ItemStateMarkerProps) {
  const { icon: Icon, className: colours } = markers[state];
  const label = startCase(state);

  return (
    <span
      title={label}
      className={cn(
        `
          flex size-6 items-center justify-center rounded-full border shadow-sm
          backdrop-blur-sm
          poster-glass:border-white/25 poster-glass:bg-black/45
          poster-glass:backdrop-blur-md
        `,
        colours,
        className,
      )}
    >
      <Icon aria-hidden className="size-3" strokeWidth={3} />
      <span className="sr-only">{label}</span>
    </span>
  );
}
