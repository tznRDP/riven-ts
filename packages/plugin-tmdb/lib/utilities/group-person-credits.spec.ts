import { expect, it } from "vitest";

import { groupPersonCredits } from "./group-person-credits.ts";

import type { PersonCastCredit } from "../schemas/person-details.schema.ts";

const movie = (
  id: number,
  releaseDate: string | null,
  character: string,
): PersonCastCredit => ({
  id,
  media_type: "movie",
  title: `Movie ${id.toString()}`,
  release_date: releaseDate,
  character,
});

const show = (
  id: number,
  firstAirDate: string,
  character: string,
  genreIds: number[] = [18],
): PersonCastCredit => ({
  id,
  media_type: "tv",
  name: `Show ${id.toString()}`,
  first_air_date: firstAirDate,
  genre_ids: genreIds,
  character,
});

const roleOf = ({ character }: PersonCastCredit) => character;

it("lists each movie or show once, with every part played in it", () => {
  const credits = groupPersonCredits(
    [
      show(1396, "2008-01-20", "Walter White"),
      show(1396, "2008-01-20", "Heisenberg"),
      show(1396, "2008-01-20", "Walter White"),
    ],
    roleOf,
  );

  expect(credits).toHaveLength(1);
  expect(credits[0]?.roles).toStrictEqual(["Walter White", "Heisenberg"]);
});

it("tells a movie and a show with the same ID apart", () => {
  expect(
    groupPersonCredits(
      [movie(1, "2010-01-01", "Hal"), show(1, "2011-01-01", "Hal")],
      roleOf,
    ),
  ).toHaveLength(2);
});

it("puts undated credits first, as they're still to come, then the newest", () => {
  const credits = groupPersonCredits(
    [
      movie(1, "2001-05-01", "A"),
      movie(2, null, "B"),
      movie(3, "2019-11-01", "C"),
      movie(4, "", "D"),
    ],
    roleOf,
  );

  expect(credits.map(({ credit }) => credit.id)).toStrictEqual([2, 4, 3, 1]);
});

it("leaves out talk and news shows", () => {
  const credits = groupPersonCredits(
    [
      show(1, "1954-09-27", "Self - Guest", [10_767]),
      show(2, "1999-01-01", "Self", [10_763]),
      show(3, "2008-01-20", "Walter White"),
    ],
    roleOf,
  );

  expect(credits.map(({ credit }) => credit.id)).toStrictEqual([3]);
});

it("keeps a credit with no named part, without a role", () => {
  expect(
    groupPersonCredits([movie(1, "2020-01-01", " ")], roleOf),
  ).toStrictEqual([{ credit: movie(1, "2020-01-01", " "), roles: [] }]);
});
