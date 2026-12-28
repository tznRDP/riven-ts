import { faker } from "@faker-js/faker";
import { HttpResponse } from "msw/http";
import { Activity, useState } from "react";
import { expect, screen, waitFor, within } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { GET_LIBRARY_ITEMS } from "#app/(protected)/library/_queries/get-library-items.query.ts";
import { LibraryPage } from "#app/(protected)/library/page.client.tsx";
import { Button } from "#components/_ui/button.tsx";
import { api } from "#mocks/graphql.ts";
import { createHasPermissionHandler } from "#mocks/handlers/has-permission.handler.ts";
import {
  createLibraryHandlers,
  libraryItems,
} from "#mocks/handlers/library.handler.ts";

import type { GetLibraryItemsQuery } from "#app/(protected)/library/_queries/get-library-items.query.typegen.ts";
import type { Decorator, StoryContext } from "@storybook/nextjs-vite";
import type { PropsWithChildren } from "react";

//#region Helpers
function PageToLeave({ children }: PropsWithChildren) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <>
      <Button
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        {isOpen ? "Leave" : "Go back"}
      </Button>
      <Activity mode={isOpen ? "visible" : "hidden"}>{children}</Activity>
    </>
  );
}

const withPageToLeave: Decorator = (Story) => (
  <PageToLeave>
    <Story />
  </PageToLeave>
);

const leave = async ({
  canvas,
  userEvent,
}: Pick<StoryContext, "canvas" | "userEvent">) => {
  await userEvent.click(canvas.getByRole("button", { name: "Leave" }));
};

const goBack = async ({
  canvas,
  userEvent,
}: Pick<StoryContext, "canvas" | "userEvent">) => {
  await userEvent.click(canvas.getByRole("button", { name: "Go back" }));
};

const cardOf = (canvas: StoryContext["canvas"], title: string) =>
  within(canvas.getByRole("link", { name: new RegExp(title, "u") }));

const { length: libraryItemsCount } = libraryItems;

const libraryPageSize = 25;
const libraryPageCount = 3;

/**
 * Builds one page of library items, numbered continuously across pages.
 */
const createLibraryPage = (page: number) =>
  Array.from({ length: libraryPageSize }).map((_, index) => {
    const position = String((page - 1) * libraryPageSize + index + 1);

    return {
      __typename: "Movie",
      id: position,
      type: "movie",
      title: `Item ${position}`,
      releaseDate: "2024-06-01",
      year: 2024,
      posterUrl: faker.image.urlPicsumPhotos({ width: 200, height: 300 }),
      primaryExternalId: `external-${position}`,
      state: "completed",
    } as const satisfies GetLibraryItemsQuery["mediaItems"]["items"][number];
  });

/**
 * Asserts that exactly the given library items are displayed.
 */
const expectVisibleItems = async (
  { canvas, step }: Pick<StoryContext, "canvas" | "step">,
  expectedTitles: string[],
) => {
  await step("Wait for items to update", async () => {
    await waitFor(async () => {
      for (const { title } of libraryItems) {
        await expect(canvas.queryByText(title)).toBe(
          expectedTitles.includes(title) ? canvas.getByText(title) : null,
        );
      }
    });
  });
};

/**
 * Opens a filter dropdown, then selects one of its options.
 */
const selectFilterOption = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  trigger: RegExp,
  option: string,
) => {
  await userEvent.type(
    canvas.getByRole("combobox", { name: trigger }),
    `${option}{Enter}`,
  );
};
//#endregion

const meta = preview.meta({
  title: "Pages / Library",
  component: LibraryPage,
  args: {
    canManageItems: true,
  },
  beforeEach({ msw }) {
    msw.use(
      createHasPermissionHandler({ item: ["retry", "reset", "delete"] }),
      ...createLibraryHandlers(),
    );
  },
});

export const Default = meta.story({
  args: {
    totalItems: libraryItemsCount,
    items: libraryItems,
    endCursor: null,
    hasNextPage: false,
  },
});

Default.test(
  "Shows matching items when a search term is entered",
  async ({ canvas, userEvent, step }) => {
    await userEvent.type(canvas.getByPlaceholderText(/search/iu), "arcane");

    await expectVisibleItems({ canvas, step }, ["Arcane"]);
  },
);

Default.test(
  "Shows matching items when the type filter is changed",
  async (context) => {
    await selectFilterOption(context, /type/iu, "tv shows");

    await expectVisibleItems(context, ["Arcane"]);

    await selectFilterOption(context, /type/iu, "movies");

    await expectVisibleItems(context, ["John Wick: Chapter 4"]);
  },
);

Default.test(
  "Shows matching items when the state filter is changed",
  async (context) => {
    await selectFilterOption(context, /state/iu, "completed");

    await expectVisibleItems(context, ["John Wick: Chapter 4"]);

    await selectFilterOption(context, /state/iu, "indexed");

    await expectVisibleItems(context, ["Arcane"]);
  },
);

Default.test("Counts what the filters match", async (context) => {
  const { canvas } = context;

  await expect(canvas.getByText("2 items")).toBeVisible();

  await selectFilterOption(context, /state/iu, "completed");

  await expect(await canvas.findByText("1 item")).toBeVisible();
});

Default.test("Sorts the items", async (context) => {
  const { canvas } = context;
  const titles = () =>
    canvas
      .getAllByRole("heading", { level: 3 })
      .map(({ textContent }) => textContent);

  await selectFilterOption(context, /sort by/iu, "release date");
  await waitFor(async () =>
    expect(titles()).toStrictEqual(["Arcane", "John Wick: Chapter 4"]),
  );

  await selectFilterOption(context, /state/iu, "completed");
  await expectVisibleItems(context, ["John Wick: Chapter 4"]);
  // A filter keeps the order that was picked
  await expect(
    canvas.getByRole("combobox", { name: /sort by/iu }),
  ).toHaveTextContent("Release date");
});

/** What the bar at the bottom says, with its buttons */
const selectionBar = async ({ canvas }: Pick<StoryContext, "canvas">) => {
  const clearButton = await canvas.findByRole("button", {
    name: "Clear selection",
  });
  const bar = clearButton.closest<HTMLElement>(".fixed");

  expect.assert(bar);

  return within(bar);
};

/** Waits until nothing is being selected, so the bar is gone. */
const expectNoSelectionBar = async ({
  canvas,
}: Pick<StoryContext, "canvas">) => {
  await waitFor(async () =>
    expect(
      canvas.queryByRole("button", { name: "Clear selection" }),
    ).not.toBeInTheDocument(),
  );
};

Default.test(
  "Selects an item with a click anywhere on it, after Select",
  async (context) => {
    const { canvas, userEvent } = context;

    await userEvent.click(canvas.getByRole("button", { name: "Select" }));

    const bar = await selectionBar(context);

    // There's nothing to act on yet
    await expect(bar.getByText("0")).toBeVisible();
    await expect(bar.getByRole("button", { name: "Retry" })).toBeDisabled();

    const item = canvas.getByRole("link", { name: /Arcane/u });

    await userEvent.click(item);

    await expect(await bar.findByText("1")).toBeVisible();
    await expect(
      canvas.getByRole("checkbox", { name: "Select Arcane" }),
    ).toBeChecked();
    await expect(bar.getByRole("button", { name: "Retry" })).toBeEnabled();

    await userEvent.click(item);

    await expect(await bar.findByText("0")).toBeVisible();

    await userEvent.click(bar.getByRole("button", { name: "Clear selection" }));
    await expectNoSelectionBar(context);
  },
);

Default.test(
  "Lets go of what's selected with Select, or a new search",
  async (context) => {
    const { canvas, userEvent } = context;
    const select = canvas.getByRole("button", { name: "Select" });
    const checkbox = () =>
      canvas.getByRole("checkbox", { name: "Select Arcane" });

    await userEvent.click(checkbox());
    await waitFor(async () => expect(checkbox()).toBeChecked());
    await expect(select).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(select);
    await expectNoSelectionBar(context);
    await expect(checkbox()).not.toBeChecked();

    await userEvent.click(checkbox());
    await waitFor(async () => expect(checkbox()).toBeChecked());
    await selectFilterOption(context, /type/iu, "tv shows");
    await expectVisibleItems(context, ["Arcane"]);
    await expectNoSelectionBar(context);
    await expect(checkbox()).not.toBeChecked();
  },
);

Default.test(
  "Retries everything a filter matches, and lists what still does",
  async (context) => {
    const { canvas, msw, userEvent } = context;

    msw.use(
      ...createLibraryHandlers([
        ...libraryItems,
        { ...libraryItems[0], id: "3", title: "Heretic", state: "failed" },
      ]),
    );

    await selectFilterOption(context, /state/iu, "failed");
    await expect(await canvas.findByText("Heretic")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Select" }));

    const bar = await selectionBar(context);

    await userEvent.click(bar.getByRole("button", { name: "Select All" }));
    await expect(await bar.findByText("1")).toBeVisible();
    await userEvent.click(bar.getByRole("button", { name: "Retry" }));

    await expect(await screen.findByText("Retrying 1 item")).toBeVisible();
    // It isn't failed anymore
    await expect(await canvas.findByText("No items found")).toBeVisible();
    await expectNoSelectionBar(context);
  },
);

Default.test(
  "Says which items there was nothing to retry for",
  async (context) => {
    const { canvas, userEvent } = context;

    await userEvent.click(canvas.getByRole("button", { name: "Select" }));

    const bar = await selectionBar(context);

    await userEvent.click(bar.getByRole("button", { name: "Select All" }));
    await expect(await bar.findByText("2")).toBeVisible();
    await userEvent.click(bar.getByRole("button", { name: "Retry" }));

    await expect(
      await screen.findByText("Retrying 1 of 2 items"),
    ).toBeVisible();
    await expect(
      screen.getByText("The rest: Nothing is missing"),
    ).toBeVisible();
  },
);

Default.test("Asks before it deletes the selected items", async (context) => {
  const { canvas, userEvent } = context;

  await userEvent.click(
    canvas.getByRole("checkbox", { name: "Select Arcane" }),
  );

  const bar = await selectionBar(context);

  await userEvent.click(bar.getByRole("button", { name: "Delete" }));

  const dialog = within(await screen.findByRole("alertdialog"));

  await waitFor(async () =>
    expect(
      dialog.getByRole("heading", { name: "Delete 1 item?" }),
    ).toBeVisible(),
  );

  await userEvent.click(dialog.getByRole("button", { name: "Delete 1 item" }));

  await expect(await screen.findByText("Deleted 1 item")).toBeVisible();
  await expectVisibleItems(context, ["John Wick: Chapter 4"]);
  await expect(await canvas.findByText("1 item")).toBeVisible();
});

export const WithoutPermissionToManage = Default.extend({
  args: {
    canManageItems: false,
  },
});

WithoutPermissionToManage.test("Has nothing to select", async ({ canvas }) => {
  await expect(
    canvas.queryByRole("button", { name: "Select" }),
  ).not.toBeInTheDocument();
  await expect(canvas.queryAllByRole("checkbox")).toHaveLength(0);
});

Default.test(
  'Resets the form when "Clear all filters" is clicked',
  async (context) => {
    const { canvas, userEvent, step } = context;

    const searchInput = canvas.getByPlaceholderText(/search/iu);

    await step("Filter out every item", async () => {
      await userEvent.type(searchInput, "nothing matches this");
      await selectFilterOption(context, /type/iu, "tv shows");
      await selectFilterOption(context, /state/iu, "completed");

      await expect(
        await canvas.findByText(/no items found/iu),
      ).toBeInTheDocument();
    });

    await step("Clear all filters", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: /clear all filters/iu }),
      );
    });

    await expect(searchInput).toHaveValue("");
    await expect(
      canvas.getByRole("combobox", { name: /type/iu }),
    ).toHaveTextContent("All types");
    await expect(
      canvas.getByRole("combobox", { name: /state/iu }),
    ).toHaveTextContent("All states");

    await expectVisibleItems(
      context,
      libraryItems.map(({ title }) => title),
    );
  },
);

export const OnAPageToLeave = Default.extend({
  decorators: [withPageToLeave],
});

OnAPageToLeave.test(
  "Shows the items as they are now after going back to it",
  async (context) => {
    const { canvas, msw } = context;

    await expect(cardOf(canvas, "Arcane").getByText("Indexed")).toBeVisible();

    await leave(context);

    msw.use(
      ...createLibraryHandlers([
        libraryItems[0],
        { ...libraryItems[1], state: "completed" },
        { ...libraryItems[0], id: "3", title: "Heretic", state: "failed" },
      ]),
    );

    await goBack(context);

    await expect(await canvas.findByText("3 items")).toBeVisible();
    await expect(cardOf(canvas, "Arcane").getByText("Completed")).toBeVisible();
    await expect(cardOf(canvas, "Heretic").getByText("Failed")).toBeVisible();
  },
);

OnAPageToLeave.test(
  "Keeps its filter after going back to it, and leaves out what no longer matches",
  async (context) => {
    const { canvas, msw } = context;

    await selectFilterOption(context, /state/iu, "indexed");
    await expectVisibleItems(context, ["Arcane"]);

    await leave(context);

    msw.use(
      ...createLibraryHandlers([
        libraryItems[0],
        { ...libraryItems[1], state: "completed" },
      ]),
    );

    await goBack(context);

    await expect(await canvas.findByText("No items found")).toBeVisible();
    await expect(
      canvas.getByRole("combobox", { name: /state/iu }),
    ).toHaveTextContent("Indexed");

    await leave(context);

    msw.use(...createLibraryHandlers());

    await goBack(context);

    await expectVisibleItems(context, ["Arcane"]);
  },
);

OnAPageToLeave.test(
  "Lets go of what's selected after going back to it",
  async (context) => {
    const { canvas, userEvent } = context;

    await userEvent.click(
      canvas.getByRole("checkbox", { name: "Select Arcane" }),
    );
    await selectionBar(context);

    await leave(context);
    await goBack(context);

    await expectNoSelectionBar(context);
    await expect(
      canvas.getByRole("checkbox", { name: "Select Arcane" }),
    ).not.toBeChecked();
  },
);

OnAPageToLeave.test(
  "Stays as it was when Riven can't be reached",
  async (context) => {
    const { canvas, msw } = context;
    let requestCount = 0;

    await leave(context);

    msw.use(
      api.query(GET_LIBRARY_ITEMS, () => {
        requestCount += 1;

        return HttpResponse.error();
      }),
    );

    await goBack(context);

    await waitFor(async () => expect(requestCount).toBeGreaterThan(0));
    await expectVisibleItems(
      context,
      libraryItems.map(({ title }) => title),
    );
    await expect(canvas.getByText("2 items")).toBeVisible();
  },
);

export const MultiplePages = meta.story({
  args: {
    totalItems: libraryPageSize * libraryPageCount,
    items: createLibraryPage(1),
    endCursor: "1",
    hasNextPage: true,
  },
  parameters: {
    snapshot: {
      // Scrolling the Load More button into view would fetch the next page mid-snapshot
      fullPage: false,
    },
  },
  beforeEach({ msw }) {
    msw.use(
      api.query(GET_LIBRARY_ITEMS, ({ variables }) => {
        const page = variables.after ? Number(variables.after) + 1 : 1;

        return HttpResponse.json({
          data: {
            mediaItems: {
              __typename: "MediaItemCursor",
              hasNextPage: page < libraryPageCount,
              hasPrevPage: page > 1,
              totalCount: libraryPageSize * libraryPageCount,
              endCursor: String(page),
              items: createLibraryPage(page),
            },
          },
        });
      }),
    );
  },
});

MultiplePages.test(
  "Loads the next page when Load More is clicked",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: /load more/iu }),
    );

    await expect(await canvas.findByText("Item 26")).toBeInTheDocument();
    await expect(
      canvas.getByText(`Item ${String(libraryPageSize * 2)}`),
    ).toBeInTheDocument();
  },
);

MultiplePages.test(
  "Stops loading once the last page has been fetched",
  async ({ canvas, userEvent }) => {
    const loadMore = async () => {
      await userEvent.click(
        await canvas.findByRole("button", { name: /load more/iu }),
      );
    };

    // Wait for each page separately, so every fetch gets its own timeout
    for (let page = 2; page <= libraryPageCount; page++) {
      await loadMore();

      await expect(
        await canvas.findByText(`Item ${String(libraryPageSize * page)}`),
      ).toBeInTheDocument();
    }

    // The count says there's nothing more to load
    await waitFor(async () => {
      await expect(
        canvas.queryByRole("button", { name: /load more|loading/iu }),
      ).not.toBeInTheDocument();
    });
  },
);

export const MultiplePagesToLeave = MultiplePages.extend({
  decorators: [withPageToLeave],
});

MultiplePagesToLeave.test(
  "Has every page that was loaded after going back to it, and goes on from there",
  async (context) => {
    const { canvas, msw, userEvent } = context;
    const [changedItem, ...otherItems] = createLibraryPage(2);

    expect.assert(changedItem);

    const itemsByThen = [
      ...createLibraryPage(1).slice(1),
      { ...changedItem, state: "failed" as const },
      ...otherItems,
      ...createLibraryPage(3),
    ];

    await userEvent.click(
      await canvas.findByRole("button", { name: /load more/iu }),
    );
    await expect(await canvas.findByText("Item 50")).toBeInTheDocument();

    await leave(context);

    msw.use(
      api.query(GET_LIBRARY_ITEMS, ({ variables }) => {
        const start = Number(variables.after ?? 0);
        const end = start + (variables.itemsPerPage ?? libraryPageSize);

        return HttpResponse.json({
          data: {
            mediaItems: {
              __typename: "MediaItemCursor",
              hasNextPage: end < itemsByThen.length,
              hasPrevPage: start > 0,
              totalCount: itemsByThen.length,
              endCursor: String(end),
              items: itemsByThen.slice(start, end),
            },
          },
        });
      }),
    );

    await goBack(context);

    await expect(await canvas.findByText("74 items")).toBeVisible();
    await expect(canvas.queryByText("Item 1")).not.toBeInTheDocument();
    await expect(cardOf(canvas, "Item 26").getByText("Failed")).toBeVisible();
    await expect(canvas.getAllByRole("link")).toHaveLength(50);

    await userEvent.click(
      await canvas.findByRole("button", { name: /load more/iu }),
    );

    await waitFor(async () =>
      expect(canvas.getAllByRole("link")).toHaveLength(74),
    );
    await expect(canvas.getByText("Item 75")).toBeInTheDocument();
  },
);

export const NoItems = meta.story({
  args: {
    totalItems: 0,
    items: [],
    endCursor: null,
    hasNextPage: false,
  },
});

export const NoItemsMatchingFilter = Default.extend({
  async play({ canvas, userEvent, step, context }) {
    await step("Filter out every item", async () => {
      await userEvent.type(
        canvas.getByPlaceholderText(/search/iu),
        "nothing matches this",
      );

      await selectFilterOption(context, /type/iu, "tv shows");
      await selectFilterOption(context, /state/iu, "completed");

      await expect(
        await canvas.findByText(/no items found/iu),
      ).toBeInTheDocument();
    });
  },
});
