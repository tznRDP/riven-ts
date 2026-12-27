import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { DateTime } from "luxon";

import { preview } from "#.storybook/preview.tsx";
import { CalendarPage } from "#app/(protected)/calendar/page.client.tsx";

const meta = preview.meta({
  title: "Pages / Calendar",
  component: CalendarPage,
  args: {
    calendar: {
      data: [
        {
          id: UUID.parse(crypto.randomUUID()),
          primaryExternalId: "94605",
          type: "episode" as const,
          title: "Finally Got the Name Right",
          show: {
            title: "Arcane",
            posterPath:
              "https://image.tmdb.org/t/p/w500/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg",
          },
          releaseDate: DateTime.now().toISO(),
          seasonNumber: 2,
          number: 3,
          finaleType: null,
          state: "completed" as const,
        },
        {
          id: UUID.parse(crypto.randomUUID()),
          primaryExternalId: "603692",
          type: "movie" as const,
          title: "John Wick: Chapter 4",
          genres: ["Action", "Thriller", "Crime"],
          posterPath:
            "https://image.tmdb.org/t/p/w500/vZloFAK7NmvMGKE7VkF5UHaz0I.jpg",
          releaseDate: DateTime.now().plus({ days: 2 }).toISO(),
          state: "completed" as const,
        },
        {
          id: UUID.parse(crypto.randomUUID()),
          primaryExternalId: "1399",
          type: "show" as const,
          title: "Game of Thrones",
          posterPath:
            "https://image.tmdb.org/t/p/w500/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg",
          releaseDate: DateTime.now().minus({ months: 1 }).toISO(),
          state: "completed" as const,
        },
      ],
      month: {
        month: DateTime.now().month,
        year: DateTime.now().year,
      },
    },
  },
});

export const WithReleases = meta.story();
