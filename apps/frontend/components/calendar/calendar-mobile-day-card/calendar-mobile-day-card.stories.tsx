import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { DateTime } from "luxon";

import { preview } from "#.storybook/preview.tsx";
import { CalendarMobileDayCard } from "#components/calendar/calendar-mobile-day-card/calendar-mobile-day-card.tsx";

import type { CalendarDay } from "#components/calendar/types.d.ts";

const meta = preview.meta({
  title: "Calendar / CalendarMobileDayCard",
  component: CalendarMobileDayCard,
  args: {
    day: {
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
      ],
    } satisfies CalendarDay,
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story({
  args: {
    isToday: false,
  },
});

export const Today = meta.story({
  args: {
    isToday: true,
  },
});
