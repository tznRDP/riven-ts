import type { CalendarItemType } from "#components/calendar/types.d.ts";

const typeStyles = {
  movie: {
    item: "border-orange-500/30 bg-orange-500/20 text-orange-300 hover:bg-orange-500/30",
    icon: "text-orange-400",
  },
  episode: {
    item: "border-blue-500/30 bg-blue-500/20 text-blue-300 hover:bg-blue-500/30",
    icon: "text-blue-400",
  },
  show: {
    item: "border-purple-500/30 bg-purple-500/20 text-purple-300 hover:bg-purple-500/30",
    icon: "text-purple-400",
  },
  season: {
    item: "border-green-500/30 bg-green-500/20 text-green-300 hover:bg-green-500/30",
    icon: "text-green-400",
  },
  special: {
    item: "border-sky-500/30 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30",
    icon: "text-sky-400",
  },
} satisfies Record<CalendarItemType, { item: string; icon: string }>;

export function getTypeStyle(type: CalendarItemType) {
  return typeStyles[type];
}
