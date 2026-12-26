import { HttpResponse } from "msw/http";
import { expect, screen, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { ON_ITEM_REQUEST_CHANGED } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/_subscriptions/on-item-request-changed.subscription.ts";
import { REQUEST_ITEM } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/request-item/_mutations/request-item.mutation.ts";
import { api } from "#mocks/graphql.ts";
import { createHasPermissionHandler } from "#mocks/handlers/has-permission.handler.ts";
import { ITEM_REQUEST_PROCESSING_MS } from "#mocks/handlers/media-details.handler.ts";
import { createMediaItemStatesHandler } from "#mocks/handlers/media-item-states.handler.ts";

import { itCollection, itInLibrary } from "./collection.fixtures.ts";
import { CollectionPage } from "./page.client.tsx";

import type { GetMediaItemStatesQuery } from "#components/providers/media-item-states/_queries/get-media-item-states.query.typegen.ts";
import type { StoryContext } from "@storybook/nextjs-vite";

type LibraryItems = GetMediaItemStatesQuery["mediaItemsByExternalIds"];

/**
 * A library that adds the movies it's asked for in the background, a moment
 * after the request has been answered, as Riven does.
 */
const mockLibrary = (
  { msw }: Pick<StoryContext, "msw">,
  initialItems: LibraryItems,
) => {
  const libraryItems = [...initialItems];
  const subscribers = new Map<string, () => void>();

  msw.use(
    createHasPermissionHandler({ item: ["request"] }),
    createMediaItemStatesHandler(libraryItems),
    api.subscription(ON_ITEM_REQUEST_CHANGED, ({ subscription, finalize }) => {
      const tmdbId = subscription.variables.tmdbId ?? "";

      subscribers.set(tmdbId, () => {
        subscription.publish({
          data: { itemRequestChanged: crypto.randomUUID() },
        });
      });

      finalize(() => {
        subscribers.delete(tmdbId);
      });
    }),
    api.mutation(REQUEST_ITEM, ({ variables: { input } }) => {
      const { tmdbId, type } = input;

      expect.assert(tmdbId);

      setTimeout(() => {
        libraryItems.push({
          __typename: "Movie",
          id: `requested-${tmdbId}`,
          type,
          state: "indexed",
          isRequested: true,
          primaryExternalId: tmdbId,
        });

        subscribers.get(tmdbId)?.();
      }, ITEM_REQUEST_PROCESSING_MS);

      return HttpResponse.json({ data: { requestItem: true } });
    }),
  );
};

const meta = preview.meta({
  title: "Pages / CollectionDetails",
  component: CollectionPage,
  args: { data: itCollection },
  beforeEach(context) {
    mockLibrary(context, itInLibrary);
  },
});

export const Default = meta.story();

Default.test(
  "Shows the collection's name, size and overview",
  async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 1, name: "It Collection" }),
    ).toBeVisible();
    await expect(canvas.getByText("2 movies")).toBeVisible();
    await expect(canvas.getByText(/the losers club/iu)).toBeVisible();
  },
);

Default.test(
  "Links each movie to its details page, oldest first",
  async ({ canvas }) => {
    const movies = within(
      canvas.getByRole("region", { name: "Movies" }),
    ).getAllByRole("link");

    await expect(
      movies.map((movie) => movie.getAttribute("href")),
    ).toStrictEqual([
      "/details/media/movie/346364",
      "/details/media/movie/1500003",
    ]);
  },
);

Default.test("Marks the movies already in the library", async ({ canvas }) => {
  const [inLibrary, notInLibrary] = within(
    canvas.getByRole("region", { name: "Movies" }),
  ).getAllByRole("link");

  expect.assert(inLibrary && notInLibrary);

  await expect(
    await within(inLibrary).findByText("Completed"),
  ).toBeInTheDocument();
  await expect(
    within(notInLibrary).queryByText("Completed"),
  ).not.toBeInTheDocument();
});

Default.test(
  "Requests the movies that aren't in the library yet, from one button",
  async ({ canvas, userEvent }) => {
    await canvas.findByText("Completed");
    await userEvent.click(
      canvas.getByRole("button", { name: "Request Collection" }),
    );

    const dialog = within(await screen.findByRole("alertdialog"));
    const [inLibrary, notInLibrary] = dialog.getAllByRole("checkbox");

    expect.assert(inLibrary && notInLibrary);

    await expect(inLibrary).toBeChecked();
    await expect(inLibrary).toBeDisabled();
    await expect(notInLibrary).toBeChecked();
    await expect(notInLibrary).toBeEnabled();

    await userEvent.click(
      dialog.getByRole("button", { name: "Request Selected" }),
    );

    await expect(await screen.findByText("Requested 1 movie")).toBeVisible();
    // Riven adds it in the background, and its poster then says so
    await expect(await canvas.findByText("Indexed")).toBeInTheDocument();
    // With the whole collection in the library, there's nothing left to request
    await expect(
      canvas.queryByRole("button", { name: "Request Collection" }),
    ).not.toBeInTheDocument();
  },
);

/** None of it is in the library */
export const NotInLibrary = meta.story({
  beforeEach(context) {
    mockLibrary(context, []);
  },
});

NotInLibrary.test(
  "Leaves out the movies that are unticked",
  async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Request Collection" });

    await waitFor(async () => expect(button).toBeEnabled());
    await userEvent.click(button);

    const dialog = within(await screen.findByRole("alertdialog"));

    await userEvent.click(
      dialog.getByRole("checkbox", { name: "It Chapter 2" }),
    );
    await userEvent.click(
      dialog.getByRole("button", { name: "Request Selected" }),
    );

    await expect(await screen.findByText("Requested 1 movie")).toBeVisible();
    await expect(await canvas.findAllByText("Indexed")).toHaveLength(1);
    // The one left out can still be requested
    await expect(button).toBeVisible();
  },
);

NotInLibrary.test(
  "Can untick them all, and tick them all again",
  async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Request Collection" });

    await waitFor(async () => expect(button).toBeEnabled());
    await userEvent.click(button);

    const dialog = within(await screen.findByRole("alertdialog"));
    const submitButton = dialog.getByRole("button", {
      name: "Request Selected",
    });

    await userEvent.click(dialog.getByRole("button", { name: "Deselect all" }));

    for (const checkbox of dialog.getAllByRole("checkbox")) {
      await expect(checkbox).not.toBeChecked();
    }

    await expect(submitButton).toBeDisabled();

    await userEvent.click(dialog.getByRole("button", { name: "Select all" }));

    for (const checkbox of dialog.getAllByRole("checkbox")) {
      await expect(checkbox).toBeChecked();
    }

    await expect(submitButton).toBeEnabled();
  },
);

// TMDB has no overview or backdrop for some collections
export const WithoutOverviewOrBackdrop = meta.story({
  args: { data: { ...itCollection, overview: null, backdropUrl: null } },
});

WithoutOverviewOrBackdrop.test(
  "Still shows the collection's movies",
  async ({ canvas }) => {
    await expect(
      within(canvas.getByRole("region", { name: "Movies" })).getAllByRole(
        "link",
      ),
    ).toHaveLength(2);
  },
);
