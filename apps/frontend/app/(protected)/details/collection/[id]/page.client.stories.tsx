import { expect, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { createMediaItemStatesHandler } from "#mocks/handlers/media-item-states.handler.ts";

import { itCollection, itInLibrary } from "./collection.fixtures.ts";
import { CollectionPage } from "./page.client.tsx";

const meta = preview.meta({
  title: "Pages / CollectionDetails",
  component: CollectionPage,
  args: { data: itCollection },
  beforeEach({ msw }) {
    msw.use(createMediaItemStatesHandler(itInLibrary));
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
