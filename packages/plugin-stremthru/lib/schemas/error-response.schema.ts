import z from "zod";

/** Text StremThru leaves empty, or out, when it has none */
const OptionalText = z
  .string()
  .trim()
  .transform((text) => (text === "" ? undefined : text))
  .optional();

/**
 * What StremThru answers when a request fails. Its message is usually the store's own.
 */
export const ErrorResponse = z.object({
  error: z.object({
    code: OptionalText,
    message: OptionalText,
  }),
});

export type ErrorResponse = z.infer<typeof ErrorResponse>;
