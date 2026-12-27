import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { DateTime } from "luxon";

import { preview } from "#.storybook/preview.tsx";
import { CalendarDayCell } from "#components/calendar/calendar-day-cell/calendar-day-cell.tsx";

import type { CalendarDay } from "#components/calendar/types.d.ts";

const busyDay: CalendarDay = {
  date: DateTime.local(2024, 6, 12),
  dateKey: "2024-06-12",
  isCurrentMonth: true,
  items: [
    {
      id: UUID.parse(crypto.randomUUID()),
      primaryExternalId: "603692",
      type: "movie",
      displayType: "movie",
      title: "John Wick: Chapter 4",
      name: "John Wick: Chapter 4",
      details: "Action, Thriller, Crime",
      posterPath:
        "https://image.tmdb.org/t/p/w500/vZloFAK7NmvMGKE7VkF5UHaz0I.jpg",
      releaseDate: "2024-06-12",
      state: "completed",
    },
    {
      id: UUID.parse(crypto.randomUUID()),
      primaryExternalId: "121361",
      type: "episode",
      displayType: "episode",
      title: "Winterfell",
      show: { title: "Game of Thrones" },
      name: "Game of Thrones",
      code: "S08E01",
      details: "Season premiere · Winterfell",
      posterPath:
        "https://image.tmdb.org/t/p/w500/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg",
      releaseDate: "2024-06-12",
      seasonNumber: 8,
      number: 1,
      state: "completed",
    },
    {
      id: UUID.parse(crypto.randomUUID()),
      primaryExternalId: "371572",
      type: "show",
      displayType: "show",
      title: "Arcane",
      name: "Arcane",
      code: "S01E01-E03",
      details: "Series premiere · 3 episodes",
      posterPath:
        "https://image.tmdb.org/t/p/w500/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg",
      releaseDate: "2024-06-12",
      state: "completed",
    },
    {
      id: UUID.parse(crypto.randomUUID()),
      primaryExternalId: "82856",
      type: "episode",
      displayType: "episode",
      title: "The Shiny Trinket Maneuver",
      show: { title: "The Big Bang Theory" },
      name: "The Big Bang Theory",
      code: "S05E12",
      details: "The Shiny Trinket Maneuver",
      posterPath:
        "https://image.tmdb.org/t/p/w500/ooBGRQBdbGzBxAVfExiO8r7kloA.jpg",
      releaseDate: "2024-06-12",
      seasonNumber: 5,
      number: 12,
      state: "completed",
    },
  ],
};

const emptyDay: CalendarDay = {
  date: DateTime.local(2024, 6, 15),
  dateKey: "2024-06-15",
  isCurrentMonth: true,
  items: [],
};

const outsideMonthDay: CalendarDay = {
  ...emptyDay,
  date: DateTime.local(2024, 5, 30),
  dateKey: "2024-05-30",
  isCurrentMonth: false,
};

const meta = preview.meta({
  title: "Calendar / CalendarDayCell",
  component: CalendarDayCell,
  decorators: [
    (Story) => (
      <div className="w-40">
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story({
  args: {
    day: busyDay,
    isToday: false,
  },
});

export const Today = meta.story({
  args: {
    day: busyDay,
    isToday: true,
  },
});

export const Empty = meta.story({
  args: {
    day: emptyDay,
    isToday: false,
  },
});

export const OutsideMonth = meta.story({
  args: {
    day: outsideMonthDay,
    isToday: false,
  },
});
