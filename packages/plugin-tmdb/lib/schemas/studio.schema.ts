import z from "zod";

import { createPagedResponseSchema } from "./create-paged-response-schema.ts";

/**
 * What `company/{id}` and `search/company` both return of a production company.
 */
export const Studio = z.object({
  id: z.int(),
  name: z.string(),
  logo_path: z.string().nullish(),
});

export type Studio = z.infer<typeof Studio>;

export const StudioListResponse = createPagedResponseSchema(Studio);
