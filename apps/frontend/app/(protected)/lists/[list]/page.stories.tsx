import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import {
  createTmdbDiscoverHandler,
  createTmdbTrendingMoviesHandler,
  createTmdbTrendingShowsHandler,
} from "#mocks/handlers/home.handler.ts";

import TitleListPage from "./page.tsx";

const meta = preview.meta({
  title: "Pages / Lists / Titles",
  component: TitleListPage,
  args: {
    searchParams: Promise.resolve({}),
  },
  beforeEach({ msw }) {
    msw.use(
      createTmdbDiscoverHandler(),
      createTmdbTrendingMoviesHandler(),
      createTmdbTrendingShowsHandler(),
    );
  },
});

export const Trending = meta.story({
  args: {
    params: Promise.resolve({ list: "trending" }),
  },
});

Trending.test(
  "Lists the movies and shows trending today",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { level: 1, name: "Trending" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: /Avengers: Endgame/u }),
    ).toHaveAttribute("href", "/details/media/movie/299534");
    await expect(
      canvas.getByRole("link", { name: /Breaking Bad/u }),
    ).toHaveAttribute("href", "/details/media/show/81189");
  },
);

Trending.test(
  "Lists what the address says, and switches one thing at a time",
  { args: { searchParams: Promise.resolve({ type: "show", time: "week" }) } },
  async ({ canvas, userEvent }) => {
    await expect(
      await canvas.findByRole("link", { name: /Arcane/u }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("link", { name: /The Odyssey/u }),
    ).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Movies" }));

    await expect(getRouter().replace).toHaveBeenCalledWith(
      "/lists/trending?type=movie&time=week",
      { scroll: false },
    );
  },
);

export const Popular = meta.story({
  args: {
    params: Promise.resolve({ list: "popular" }),
  },
});

Popular.test("Lists popular movies and shows", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("heading", { level: 1, name: "Popular" }),
  ).toBeVisible();
  await expect(
    canvas.getByRole("link", { name: /Clown in a Cornfield/u }),
  ).toHaveAttribute("href", "/details/media/movie/1156593");
  await expect(canvas.getByRole("link", { name: /Arcane/u })).toBeVisible();
  await expect(
    canvas.queryByRole("button", { name: "This Week" }),
  ).not.toBeInTheDocument();
});

export const UpcomingShows = meta.story({
  args: {
    params: Promise.resolve({ list: "upcoming" }),
    searchParams: Promise.resolve({ type: "show" }),
  },
});

UpcomingShows.test("Lists the shows still to come", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: /Welcome Home/u }),
  ).toHaveAttribute("href", "/details/media/show/450001");
  await expect(
    canvas.queryByRole("link", { name: /It: Chapter Three/u }),
  ).not.toBeInTheDocument();
});
