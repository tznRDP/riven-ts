import { Field, ID, ObjectType } from "type-graphql";

import type { CollectionDetails } from "../../schemas/collection-details.schema.ts";
import type z from "zod";

@ObjectType({
  description:
    "A series of movies TMDB groups together, like a trilogy. Plex builds the same collections.",
})
export class TmdbCollection {
  @Field(() => ID, { description: "The collection's TMDB ID." })
  public id!: string;

  @Field()
  public name!: string;

  @Field(() => String, { nullable: true })
  public posterUrl!: string | null;

  @Field(() => String, { nullable: true })
  public backdropUrl!: string | null;

  /** The collection's own TMDB lookup, when it has already been made. */
  public details?: z.infer<typeof CollectionDetails>;
}
