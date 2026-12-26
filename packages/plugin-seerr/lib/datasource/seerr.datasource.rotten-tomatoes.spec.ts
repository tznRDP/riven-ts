import { HttpResponse } from "msw/http";
import { expect, vi } from "vitest";

import { getMovieMovieidRatingsHandler } from "../__generated__/handlers/getMovieMovieidRatingsHandler.ts";
import { getTvTvidRatingsHandler } from "../__generated__/handlers/getTvTvidRatingsHandler.ts";
import { it } from "../__tests__/seerr.test-context.ts";
import { SeerrAPI } from "./seerr.datasource.ts";

const url = "https://www.rottentomatoes.com/m/it_2017";

it("gives a movie's critics' and audience's scores, looked up by its TMDB ID", async ({
  server,
  dataSourceMap,
}) => {
  const handler = vi.fn<(movieId: unknown) => Response>(() =>
    HttpResponse.json({
      title: "It",
      year: 2017,
      url,
      criticsScore: 85,
      criticsRating: "Certified Fresh",
      audienceScore: 84,
      audienceRating: "Upright",
    }),
  );

  server.use(
    getMovieMovieidRatingsHandler(({ params }) => handler(params["movieId"])),
  );

  await expect(
    dataSourceMap.get(SeerrAPI).getRottenTomatoesRatings("movie", "346364"),
  ).resolves.toStrictEqual({
    rottenTomatoes: {
      logo: "rottentomatoes_certified_fresh.svg",
      score: "85%",
      url,
    },
    rottenTomatoesAudience: {
      logo: "rottentomatoes_audience_fresh.svg",
      score: "84%",
      url,
    },
  });

  expect(handler).toHaveBeenCalledExactlyOnceWith("346364");
});

it("gives a show's scores, the audience's too", async ({
  server,
  dataSourceMap,
}) => {
  server.use(
    getTvTvidRatingsHandler(() =>
      HttpResponse.json({
        title: "Velma",
        year: 2023,
        url,
        criticsScore: 40,
        criticsRating: "Rotten",
        audienceScore: 7,
        audienceRating: "Spilled",
      }),
    ),
  );

  await expect(
    dataSourceMap.get(SeerrAPI).getRottenTomatoesRatings("show", "126308"),
  ).resolves.toStrictEqual({
    rottenTomatoes: { logo: "rottentomatoes_rotten.svg", score: "40%", url },
    rottenTomatoesAudience: {
      logo: "rottentomatoes_audience_rotten.svg",
      score: "7%",
      url,
    },
  });
});

it("leaves out a score that isn't known, which Seerr still gives a rating", async ({
  server,
  dataSourceMap,
}) => {
  server.use(
    getMovieMovieidRatingsHandler(() =>
      HttpResponse.json({
        title: "New Movie",
        year: 2027,
        url,
        criticsRating: "Rotten",
        audienceScore: 0,
        audienceRating: "Spilled",
      }),
    ),
    getTvTvidRatingsHandler(() =>
      HttpResponse.json({
        title: "New Show",
        year: 2027,
        url,
        criticsScore: 0,
        criticsRating: "Rotten",
        audienceScore: null,
        audienceRating: "Spilled",
      }),
    ),
  );

  const seerrApi = dataSourceMap.get(SeerrAPI);

  await expect(
    seerrApi.getRottenTomatoesRatings("movie", "1"),
  ).resolves.toStrictEqual({});
  await expect(
    seerrApi.getRottenTomatoesRatings("show", "1"),
  ).resolves.toStrictEqual({});
});

it("keeps a movie's 0% from the critics", async ({ server, dataSourceMap }) => {
  server.use(
    getMovieMovieidRatingsHandler(() =>
      HttpResponse.json({
        title: "Ballistic: Ecks vs. Sever",
        year: 2002,
        url,
        criticsScore: 0,
        criticsRating: "Rotten",
        audienceScore: 20,
        audienceRating: "Spilled",
      }),
    ),
  );

  await expect(
    dataSourceMap.get(SeerrAPI).getRottenTomatoesRatings("movie", "10550"),
  ).resolves.toMatchObject({ rottenTomatoes: { score: "0%" } });
});

it("has no scores, and logs no error, for a title that isn't on Rotten Tomatoes", async ({
  server,
  dataSourceMap,
}) => {
  server.use(
    getMovieMovieidRatingsHandler(() =>
      HttpResponse.json(
        { message: "Rotten Tomatoes ratings not found." },
        { status: 404 },
      ),
    ),
  );

  const seerrApi = dataSourceMap.get(SeerrAPI);
  const logError = vi.spyOn(seerrApi.logger, "error");

  await expect(
    seerrApi.getRottenTomatoesRatings("movie", "1"),
  ).resolves.toStrictEqual({});

  expect(logError).not.toHaveBeenCalled();
});

it("still logs and passes on other errors", async ({
  server,
  dataSourceMap,
}) => {
  server.use(
    getMovieMovieidRatingsHandler(() =>
      HttpResponse.json({ message: "Forbidden" }, { status: 403 }),
    ),
  );

  const seerrApi = dataSourceMap.get(SeerrAPI);
  const logError = vi.spyOn(seerrApi.logger, "error");

  await expect(seerrApi.getRottenTomatoesRatings("movie", "1")).rejects.toThrow(
    "403",
  );

  expect(logError).toHaveBeenCalledOnce();
});
