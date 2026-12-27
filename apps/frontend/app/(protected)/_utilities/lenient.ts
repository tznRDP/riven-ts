import type { z } from "zod";

/**
 * Something in an address that makes no sense counts as `fallback`, as if it
 * was left out. Anyone can type anything in there, and that's no reason not to
 * show the page.
 */
export const lenient = <T extends z.ZodType>(
  schema: T,
  fallback: z.output<T>,
) => schema.catch(fallback);
