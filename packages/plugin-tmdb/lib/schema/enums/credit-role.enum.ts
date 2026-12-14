import { registerEnumType } from "type-graphql";
import z from "zod";

/**
 * Which of a person's credits to list: the parts they played, or their work
 * behind the camera, like directing or writing.
 */
export const TmdbCreditRole = z.enum(["cast", "crew"]);

export type TmdbCreditRole = z.infer<typeof TmdbCreditRole>;

registerEnumType(TmdbCreditRole.enum, {
  name: "TmdbCreditRole",
  description:
    "Which of a person's credits to list: the parts they played (cast), or their work behind the camera (crew).",
});
