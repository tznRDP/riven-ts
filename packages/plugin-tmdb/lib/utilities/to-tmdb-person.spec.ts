import { expect, it } from "vitest";

import { toTmdbPerson } from "./to-tmdb-person.ts";

import type {
  PersonCastCredit,
  PersonDetails,
} from "../schemas/person-details.schema.ts";

const person = (
  knownForDepartment: string | null,
  gender: number | null,
): PersonDetails => ({
  id: 1,
  name: "Someone",
  known_for_department: knownForDepartment,
  gender,
  combined_credits: { cast: [], crew: [] },
});

it.for([
  ["Acting", 1, "Actress"],
  ["Acting", 2, "Actor"],
  ["Acting", 3, "Actor"],
  ["Acting", 0, "Actor"],
  ["Directing", 2, "Director"],
  ["Writing", 1, "Writer"],
  ["Production", 2, "Producer"],
  ["Editing", 1, "Editor"],
] as const)(
  "calls someone known for %s, with gender %i, %s",
  ([department, gender, profession]) => {
    expect(toTmdbPerson(person(department, gender)).profession).toBe(
      profession,
    );
  },
);

it("keeps the name of a department without one word for what its people do", () => {
  expect(toTmdbPerson(person("Sound", 2)).profession).toBe("Sound");
});

it("gives no profession when TMDB doesn't know what someone does", () => {
  expect(toTmdbPerson(person(null, 1)).profession).toBeNull();
  expect(toTmdbPerson(person("", 1)).profession).toBeNull();
});

type PersonCrewCredit = PersonDetails["combined_credits"]["crew"][number];

/** A part in a movie, with a backdrop named after its ID */
const movie = (
  id: number,
  votes: number,
  part: Partial<PersonCastCredit> = {},
) =>
  ({
    id,
    media_type: "movie",
    backdrop_path: `/${id.toString()}.jpg`,
    vote_count: votes,
    ...part,
  }) satisfies PersonCastCredit;

/** A part in a show, with a backdrop named after its ID */
const show = (
  id: number,
  votes: number,
  part: Partial<PersonCastCredit> = {},
) =>
  ({ ...movie(id, votes, part), media_type: "tv" }) satisfies PersonCastCredit;

/** Work behind the camera on a movie, with a backdrop named after its ID */
const job = (
  id: number,
  votes: number,
  department: string,
  credit: Partial<PersonCrewCredit> = {},
) =>
  ({
    id,
    media_type: "movie",
    backdrop_path: `/${id.toString()}.jpg`,
    vote_count: votes,
    department,
    ...credit,
  }) satisfies PersonCrewCredit;

/** The banner of someone known for a department, with these credits */
const bannerOf = (
  knownForDepartment: string | null,
  cast: PersonCastCredit[],
  crew: PersonCrewCredit[] = [],
) =>
  toTmdbPerson({
    ...person(knownForDepartment, 1),
    combined_credits: { cast, crew },
  }).backdropUrls;

const backdrop = (id: number) =>
  `https://image.tmdb.org/t/p/original/${id.toString()}.jpg`;

it("asks TMDB for a profile photo in a size it has", () => {
  expect(
    toTmdbPerson({ ...person("Acting", 1), profile_path: "/photo.jpg" })
      .profileUrl,
  ).toBe("https://image.tmdb.org/t/p/h632/photo.jpg");
});

it("fills the banner with up to five of the parts they're known for, most votes first", () => {
  expect(
    bannerOf(
      "Acting",
      [100, 700, 300, 500, 200, 600, 400].map((votes) => movie(votes, votes)),
    ),
  ).toStrictEqual([700, 600, 500, 400, 300].map(backdrop));
});

it("leaves out a cameo as themselves on a show with far more votes", () => {
  // Like Sarah Michelle Gellar, in one episode of The Big Bang Theory as herself
  expect(
    bannerOf("Acting", [
      show(1, 20_000, { character: "Herself", episode_count: 1 }),
      show(2, 3000, { character: "Buffy Summers", episode_count: 144 }),
    ]),
  ).toStrictEqual([backdrop(2)]);
});

it.for([
  "Self",
  "Herself",
  "Himself - Guest",
  "Self (archive footage)",
  "Themselves",
])("leaves out a part as %s", (character) => {
  expect(
    bannerOf("Acting", [
      movie(1, 9000, { character }),
      movie(2, 100, { character: "Mattie Ross" }),
    ]),
  ).toStrictEqual([backdrop(2)]);
});

it.for([1, 2])(
  "leaves out a guest spot of %i episodes on a show",
  (episodes) => {
    expect(
      bannerOf("Acting", [
        show(1, 9000, { character: "Kate Bishop", episode_count: episodes }),
        movie(2, 100, { character: "Mattie Ross" }),
      ]),
    ).toStrictEqual([backdrop(2)]);
  },
);

it("counts a part in three episodes of a show", () => {
  expect(
    bannerOf("Acting", [
      show(1, 9000, { character: "Kate Bishop", episode_count: 3 }),
      movie(2, 100, { character: "Mattie Ross" }),
    ]),
  ).toStrictEqual([backdrop(1), backdrop(2)]);
});

it.for([0, 5])("counts a part billed at %i in a movie", (order) => {
  expect(
    bannerOf("Acting", [
      movie(1, 9000, { character: "Emily Junk", order }),
      movie(2, 100, { character: "Mattie Ross" }),
    ]),
  ).toStrictEqual([backdrop(1), backdrop(2)]);
});

it("leaves out a small part, billed below a movie's first six names", () => {
  expect(
    bannerOf("Acting", [
      movie(1, 9000, { character: "Cici", order: 6 }),
      movie(2, 100, { character: "Mattie Ross" }),
    ]),
  ).toStrictEqual([backdrop(2)]);
});

it("uses what someone did in the department they're known for", () => {
  expect(
    bannerOf(
      "Directing",
      // A cameo in a movie with more votes than anything they directed
      [movie(1, 9000, { character: "Pennywise's Victim" })],
      [
        job(2, 300, "Directing", { job: "Director" }),
        job(3, 9000, "Crew", { job: "Thanks" }),
        job(4, 200, "Directing", { job: "Director" }),
      ],
    ),
  ).toStrictEqual([backdrop(2), backdrop(4)]);
});

it("leaves an actor's work behind the camera out", () => {
  expect(
    bannerOf(
      "Acting",
      [show(1, 100, { character: "Emily Dickinson", episode_count: 30 })],
      [job(2, 9000, "Production", { job: "Executive Producer" })],
    ),
  ).toStrictEqual([backdrop(1)]);
});

it("shows a movie or show once, whatever parts they had in it", () => {
  expect(
    bannerOf("Acting", [
      show(1, 500, { character: "Walter White", episode_count: 62 }),
      show(1, 500, { character: "Heisenberg", episode_count: 3 }),
      movie(2, 100, { character: "Dalton Trumbo" }),
    ]),
  ).toStrictEqual([backdrop(1), backdrop(2)]);
});

it("falls back to their credit with the most votes when none are parts they're known for", () => {
  expect(
    bannerOf("Acting", [
      show(1, 100, { character: "Self - Host", episode_count: 1 }),
      show(2, 900, { character: "Herself", episode_count: 1 }),
    ]),
  ).toStrictEqual([backdrop(2)]);
});

it("has no banner when none of their credits have a backdrop", () => {
  expect(
    bannerOf("Acting", [movie(1, 100, { backdrop_path: null })]),
  ).toStrictEqual([]);
});
