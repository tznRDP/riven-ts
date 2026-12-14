import { expect, it } from "vitest";

import { toTmdbPerson } from "./to-tmdb-person.ts";

import type { PersonDetails } from "../schemas/person-details.schema.ts";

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
