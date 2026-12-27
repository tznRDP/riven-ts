import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { DateTime, Settings } from "luxon";
import { expect, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { Calendar } from "#components/calendar/calendar/calendar.tsx";

const meta = preview.meta({
  title: "Calendar / Calendar",
  component: Calendar,
  args: {
    items: [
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
        releaseDate: DateTime.fromObject({
          year: 2026,
          month: 9,
          day: 4,
        }).toISO(),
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
        releaseDate: DateTime.fromObject({
          year: 2026,
          month: 9,
          day: 6,
        }).toISO(),
        state: "completed" as const,
      },
      {
        id: UUID.parse(crypto.randomUUID()),
        primaryExternalId: "1399",
        type: "show" as const,
        title: "Game of Thrones",
        posterPath:
          "https://image.tmdb.org/t/p/w500/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg",
        releaseDate: DateTime.fromObject({
          year: 2026,
          month: 8,
          day: 4,
        }).toISO(),
        state: "completed" as const,
      },
      {
        id: UUID.parse(crypto.randomUUID()),
        primaryExternalId: "94605",
        type: "episode" as const,
        title: "Bridging the Rift",
        show: {
          title: "Arcane",
          posterPath:
            "https://image.tmdb.org/t/p/w500/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg",
        },
        releaseDate: DateTime.fromObject({
          year: 2026,
          month: 9,
          day: 11,
        }).toISO(),
        seasonNumber: 0,
        number: 1,
        finaleType: null,
        state: "indexed" as const,
      },
    ],
  },
  beforeEach() {
    const now = DateTime.fromObject({
      year: 2026,
      month: 9,
      day: 4,
    });

    Settings.now = () => now.toMillis();
  },
});

export const Default = meta.story();

Default.test(
  "Navigates to the previous month when the 'Previous Month' button is clicked",
  async ({ canvas, userEvent }) => {
    const previousMonthButton = canvas.getByRole("button", {
      name: /previous month/iu,
    });

    await userEvent.click(previousMonthButton);

    const activeMonthHeading = await canvas.findByRole("heading", {
      level: 1,
      name: /august 2026/iu,
    });

    await expect(activeMonthHeading).toBeInTheDocument();
  },
);

Default.test(
  "Navigates to the next month when the 'Next Month' button is clicked",
  async ({ canvas, userEvent }) => {
    const nextMonthButton = canvas.getByRole("button", {
      name: /next month/iu,
    });

    await userEvent.click(nextMonthButton);

    const activeMonthHeading = await canvas.findByRole("heading", {
      level: 1,
      name: /october 2026/iu,
    });

    await expect(activeMonthHeading).toBeInTheDocument();
  },
);

Default.test(
  "Goes to another address for another month only",
  async ({ canvas, userEvent }) => {
    const { push } = getRouter();

    await expect(push).not.toHaveBeenCalled();

    await userEvent.click(canvas.getByRole("button", { name: /next month/iu }));

    await expect(push).toHaveBeenCalledTimes(1);
    await expect(push).toHaveBeenLastCalledWith("/calendar?month=10&year=2026");

    const today = canvas.getByRole("button", { name: "Today" });

    await userEvent.click(today);
    await userEvent.click(today);

    await expect(push).toHaveBeenCalledTimes(2);
    await expect(push).toHaveBeenLastCalledWith("/calendar?month=9&year=2026");
  },
);

export const Desktop = meta.story({
  globals: {
    viewport: {
      value: "desktop",
    },
  },
});

Desktop.test(
  "Toggles the visibility of calendar items when filters are applied",
  async ({ canvas, userEvent }) => {
    const episodeFilterCheckbox = canvas.getByRole("checkbox", {
      name: /episodes/iu,
    });

    const currentDateCell = await canvas.findByRole("gridcell", {
      current: "date",
    });

    await expect(
      await within(currentDateCell).findAllByRole("link"),
    ).toHaveLength(1);

    await userEvent.click(episodeFilterCheckbox);

    await expect(within(currentDateCell).queryAllByRole("link")).toHaveLength(
      0,
    );

    await userEvent.click(episodeFilterCheckbox);

    await expect(
      await within(currentDateCell).findAllByRole("link"),
    ).toHaveLength(1);
  },
);

Desktop.test(
  "Keeps specials when episodes are filtered out, and the other way around",
  async ({ canvas, userEvent }) => {
    const special = { name: /Arcane.*Special/u };

    await userEvent.click(canvas.getByRole("checkbox", { name: "Episodes" }));

    await expect(canvas.getByRole("link", special)).toBeInTheDocument();
    await expect(
      canvas.queryByRole("link", { name: /S02E03/u }),
    ).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("checkbox", { name: "Episodes" }));
    await userEvent.click(canvas.getByRole("checkbox", { name: "Specials" }));

    await expect(canvas.queryByRole("link", special)).not.toBeInTheDocument();
    await expect(
      canvas.getByRole("link", { name: /S02E03/u }),
    ).toBeInTheDocument();
  },
);

Desktop.test(
  "Adjusts the calendar based on the current locale",
  {
    afterEach() {
      Settings.resetCaches();
    },
  },
  async ({ canvas, userEvent, step }) => {
    const filterButton = canvas.getByRole("checkbox", {
      name: /episodes/iu,
    });

    const testCases = [
      {
        locale: "en-GB",
        expectedMonthResults: [
          {
            datetime: DateTime.fromObject({ year: 2026, month: 8 }),
            expectedDayCells: 42,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 7,
              day: 27,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 9 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 8,
              day: 31,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 10 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 9,
              day: 28,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 11 }),
            expectedDayCells: 42,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 10,
              day: 26,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 12 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 11,
              day: 30,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2027, month: 1 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 12,
              day: 28,
            }),
          },
        ],
        expectedDayHeaders: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      },
      {
        locale: "en-US",
        expectedMonthResults: [
          {
            datetime: DateTime.fromObject({ year: 2026, month: 8 }),
            expectedDayCells: 42,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 7,
              day: 26,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 9 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 8,
              day: 30,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 10 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 9,
              day: 27,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 11 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 11,
              day: 1,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 12 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 11,
              day: 29,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2027, month: 1 }),
            expectedDayCells: 42,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 12,
              day: 27,
            }),
          },
        ],
        expectedDayHeaders: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      },
      {
        locale: "fa-IR",
        expectedMonthResults: [
          {
            datetime: DateTime.fromObject({ year: 2026, month: 8 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 8,
              day: 1,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 9 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 8,
              day: 29,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 10 }),
            expectedDayCells: 42,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 9,
              day: 26,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 11 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 10,
              day: 31,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2026, month: 12 }),
            expectedDayCells: 35,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 11,
              day: 28,
            }),
          },
          {
            datetime: DateTime.fromObject({ year: 2027, month: 1 }),
            expectedDayCells: 42,
            firstDayDatetime: DateTime.fromObject({
              year: 2026,
              month: 12,
              day: 26,
            }),
          },
        ],
        expectedDayHeaders: [
          "شنبه",
          "یکشنبه",
          "دوشنبه",
          "سه‌شنبه",
          "چهارشنبه",
          "پنجشنبه",
          "جمعه",
        ],
      },
    ] as const;

    for (const testCase of testCases) {
      await step(testCase.locale, async () => {
        Settings.defaultLocale = testCase.locale;

        await userEvent.dblClick(filterButton); // Force a re-render after updating the locale

        await step(
          `Verify day headers match the expected order (${testCase.expectedDayHeaders.toString()})`,
          async () => {
            const dayHeaders = await canvas.findAllByRole("columnheader");

            for (let i = 0; i < dayHeaders.length; i++) {
              const expectedDayHeader = testCase.expectedDayHeaders[i];

              if (expectedDayHeader == null) {
                throw new Error("Expected day header is missing");
              }

              await expect(dayHeaders[i]).toHaveTextContent(expectedDayHeader);
            }
          },
        );

        const previousMonthButton = await canvas.findByRole("button", {
          name: /previous month/iu,
        });

        const todayButton = canvas.getByRole("button", {
          name: /today/iu,
        });

        await userEvent.click(todayButton);

        await userEvent.click(previousMonthButton);

        const nextMonthButton = await canvas.findByRole("button", {
          name: /next month/iu,
        });

        for (const {
          datetime,
          expectedDayCells,
          firstDayDatetime,
        } of testCase.expectedMonthResults) {
          await step(
            `Verify month: ${datetime.toFormat("LLLL yyyy")}`,
            async () => {
              const dayCells = await canvas.findAllByRole("gridcell");

              await step(
                `Verify there are ${expectedDayCells.toString()} day cells`,
                async () => {
                  await expect(dayCells).toHaveLength(expectedDayCells);
                },
              );

              const expectedAccessibleName = firstDayDatetime
                .setLocale(testCase.locale)
                .toLocaleString(DateTime.DATE_FULL);

              await step(
                `Verify the first day cell is "${expectedAccessibleName}"`,
                async () => {
                  await expect(dayCells[0]).toHaveAccessibleName(
                    expectedAccessibleName,
                  );
                },
              );

              await userEvent.click(nextMonthButton);
            },
          );
        }
      });
    }
  },
);

const vinterhamn = { title: "Vinterhamn", posterPath: null };

const premiere = {
  primaryExternalId: "456245",
  releaseDate: DateTime.fromObject({ year: 2026, month: 9, day: 4 }).toISO(),
  state: "indexed",
} as const;

// A show, its first season and its first episodes all come out that day
export const NewShow = Desktop.extend({
  args: {
    items: [
      {
        ...premiere,
        id: UUID.parse(crypto.randomUUID()),
        type: "show",
        ...vinterhamn,
      },
      {
        ...premiere,
        id: UUID.parse(crypto.randomUUID()),
        type: "season",
        title: "Season 01",
        show: vinterhamn,
        number: 1,
        totalEpisodes: 8,
      },
      {
        ...premiere,
        id: UUID.parse(crypto.randomUUID()),
        type: "episode",
        title: "The Light Is Out",
        show: vinterhamn,
        seasonNumber: 1,
        number: 1,
        finaleType: null,
      },
    ],
  },
});

NewShow.test(
  "Has one entry for it, about the largest part that's shown",
  async ({ canvas, userEvent }) => {
    const day = within(
      await canvas.findByRole("gridcell", { current: "date" }),
    );
    // Whichever it's about, only the first episode comes out that day
    const name = /Vinterhamn.*S01E01.*Series premiere · The Light Is Out/u;
    const show = "/details/media/show/456245";

    await expect(day.getAllByRole("link")).toHaveLength(1);
    await expect(day.getByRole("link", { name })).toHaveAttribute("href", show);

    await userEvent.click(canvas.getByRole("checkbox", { name: "Shows" }));

    await expect(day.getAllByRole("link")).toHaveLength(1);
    await expect(day.getByRole("link", { name })).toHaveAttribute(
      "href",
      `${show}/seasons/1`,
    );

    await userEvent.click(canvas.getByRole("checkbox", { name: "Seasons" }));

    await expect(day.getAllByRole("link")).toHaveLength(1);
    await expect(day.getByRole("link", { name })).toHaveAttribute(
      "href",
      `${show}/seasons/1/episodes/1`,
    );
  },
);

export const Mobile = meta.story({
  globals: {
    viewport: {
      value: "mobile1",
    },
  },
});

Mobile.test(
  "Starts the filters next to the buttons for the month",
  async ({ canvas }) => {
    const button = canvas
      .getByRole("button", { name: /next month/iu })
      .getBoundingClientRect();
    const filter = canvas
      .getByRole("checkbox", { name: "Movies" })
      .getBoundingClientRect();

    await expect(filter.left).toBeGreaterThan(button.right);
    await expect(filter.top).toBeGreaterThan(button.top);
    await expect(filter.bottom).toBeLessThan(button.bottom);
  },
);

Mobile.test(
  "Toggles the visibility of calendar items when filters are applied",
  async ({ canvas, userEvent }) => {
    const episodeFilterCheckbox = canvas.getByRole("checkbox", {
      name: /episodes/iu,
    });

    await userEvent.click(episodeFilterCheckbox);

    await expect(
      canvas.queryByRole("listitem", {
        current: "date",
      }),
    ).not.toBeInTheDocument();

    await userEvent.click(episodeFilterCheckbox);

    await expect(
      await canvas.findByRole("listitem", {
        current: "date",
      }),
    ).toBeInTheDocument();
  },
);
