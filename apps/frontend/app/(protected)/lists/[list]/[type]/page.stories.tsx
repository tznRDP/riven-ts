import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { createTmdbDiscoverHandler } from "#mocks/handlers/home.handler.ts";

import DiscoverListPage from "./page.tsx";

const meta = preview.meta({
  title: "Pages / Lists / Discover",
  component: DiscoverListPage,
  args: {
    searchParams: Promise.resolve({}),
  },
  beforeEach({ msw }) {
    msw.use(createTmdbDiscoverHandler());
  },
});

export const PopularMovies = meta.story({
  args: {
    params: Promise.resolve({ list: "popular", type: "movies" }),
  },
});

PopularMovies.test("Lists the popular movies", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("heading", { level: 1, name: "Popular Movies" }),
  ).toBeVisible();
  await expect(
    canvas.getByRole("link", { name: /Clown in a Cornfield/u }),
  ).toHaveAttribute("href", "/details/media/movie/1156593");
});

export const UpcomingShows = meta.story({
  args: {
    params: Promise.resolve({ list: "upcoming", type: "shows" }),
  },
});

UpcomingShows.test("Lists the shows still to come", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("heading", { level: 1, name: "Upcoming Shows" }),
  ).toBeVisible();
  await expect(
    canvas.getByRole("link", { name: /Welcome Home/u }),
  ).toHaveAttribute("href", "/details/media/show/450001");
});
