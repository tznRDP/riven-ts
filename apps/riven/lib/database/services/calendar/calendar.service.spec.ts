import { Episode, Season } from "@repo/util-plugin-sdk/dto/entities";

import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

it("lists what comes out on a day with a show first, then its seasons and episodes in order", async ({
  services: { calendarService },
  indexedShowContext: { indexedShow, seasons, episodes },
}) => {
  const { releaseDate } = indexedShow;

  expect.assert(releaseDate);

  const items = await calendarService.getCalendarItems(
    releaseDate,
    releaseDate,
  );

  expect(items.map(({ id }) => id)).toStrictEqual(
    [indexedShow, ...seasons, ...episodes].map(({ id }) => id),
  );
});

it("loads the shows of seasons and episodes along with them", async ({
  services: { calendarService },
  indexedShowContext: { indexedShow },
}) => {
  const { releaseDate } = indexedShow;

  expect.assert(releaseDate);

  const items = await calendarService.getCalendarItems(
    releaseDate,
    releaseDate,
  );
  const parts = items.filter(
    (item) => item instanceof Season || item instanceof Episode,
  );

  expect(parts).toHaveLength(66);
  expect(parts.every(({ show }) => show.isInitialized())).toBe(true);
});
