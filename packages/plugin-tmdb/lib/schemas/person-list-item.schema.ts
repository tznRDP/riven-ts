import z from "zod";

import { createPagedResponseSchema } from "./create-paged-response-schema.ts";

/**
 * The person shape returned by TMDB's paged lists of people (popular, search).
 */
export const PersonListItem = z.object({
  id: z.int(),
  name: z.string(),
  profile_path: z.string().nullish(),
  known_for_department: z.string().nullish(),
  /** 0 not set, 1 female, 2 male, 3 non-binary */
  gender: z.int().nullish(),
  /** Whether they're known for adult films */
  adult: z.boolean().nullish(),
});

export type PersonListItem = z.infer<typeof PersonListItem>;

export const PersonListResponse = createPagedResponseSchema(PersonListItem);
