import { HttpResponse } from "msw/http";
import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { GET_TMDB_DISCOVER } from "#app/(protected)/_queries/get-tmdb-discover.query.ts";
import { api } from "#mocks/graphql.ts";
import { genres, popular } from "#mocks/handlers/home.handler.ts";

import { GET_TMDB_GENRE_NAMES } from "./_queries/get-tmdb-genre-names.query.ts";
import GenrePage from "./page.tsx";

const meta = preview.meta({
  title: "Pages / Lists / Genre",
  component: GenrePage,
  args: {
    params: Promise.resolve({ type: "movies", genreId: "27" }),
    searchParams: Promise.resolve({}),
  },
  beforeEach({ msw }) {
    msw.use(
      api.query(GET_TMDB_GENRE_NAMES, ({ variables: { type } }) =>
        HttpResponse.json({ data: { tmdbGenres: [...genres[type]] } }),
      ),
      api.query(GET_TMDB_DISCOVER, ({ variables: { type, filters } }) =>
        HttpResponse.json({
          data: {
            tmdbDiscover: filters?.genreIds?.includes("27")
              ? [...popular[type]]
              : [],
          },
        }),
      ),
    );
  },
});

export const HorrorMovies = meta.story();

HorrorMovies.test("Lists the genre's movies", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("heading", { level: 1, name: "Horror Movies" }),
  ).toBeVisible();
  await expect(
    canvas.getByRole("link", { name: /Clown in a Cornfield/u }),
  ).toBeVisible();
});
