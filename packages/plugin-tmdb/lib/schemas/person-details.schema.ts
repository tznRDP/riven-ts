import z from "zod";

/** A movie or show in a person's credits, as TMDB's combined credits list it */
const CreditedItem = z.object({
  id: z.int(),
  media_type: z.enum(["movie", "tv"]),
  title: z.string().optional(),
  name: z.string().optional(),
  overview: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  poster_path: z.string().nullish(),
  original_language: z.string().nullish(),
  genre_ids: z.array(z.int()).nullish(),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  vote_count: z.number().nullish(),
  /** How many episodes of a show they're in */
  episode_count: z.number().nullish(),
});

export type CreditedItem = z.infer<typeof CreditedItem>;

export const PersonCastCredit = CreditedItem.extend({
  character: z.string().nullish(),
  /** Where they're billed in a movie's cast, from 0 for the first name */
  order: z.number().nullish(),
});

export type PersonCastCredit = z.infer<typeof PersonCastCredit>;

const PersonCrewCredit = CreditedItem.extend({
  job: z.string().nullish(),
  department: z.string().nullish(),
});

/**
 * The response of `person/{id}?append_to_response=combined_credits`
 */
export const PersonDetails = z.object({
  id: z.int(),
  name: z.string(),
  biography: z.string().nullish(),
  birthday: z.string().nullish(),
  deathday: z.string().nullish(),
  place_of_birth: z.string().nullish(),
  profile_path: z.string().nullish(),
  known_for_department: z.string().nullish(),
  /** 0 not set, 1 female, 2 male, 3 non-binary */
  gender: z.int().nullish(),
  imdb_id: z.string().nullish(),
  combined_credits: z.object({
    cast: z.array(PersonCastCredit),
    crew: z.array(PersonCrewCredit),
  }),
});

export type PersonDetails = z.infer<typeof PersonDetails>;
