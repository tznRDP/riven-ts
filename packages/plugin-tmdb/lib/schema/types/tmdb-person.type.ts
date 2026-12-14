import { Field, ID, ObjectType } from "type-graphql";

import type { PersonDetails } from "../../schemas/person-details.schema.ts";

@ObjectType({
  description:
    "A person on TMDB, like an actor or a director, with their profile.",
})
export class TmdbPerson {
  @Field(() => ID, { description: "The person's TMDB ID." })
  public id!: string;

  @Field()
  public name!: string;

  @Field(() => String, { nullable: true })
  public biography!: string | null;

  @Field(() => Date, {
    nullable: true,
    description:
      "As midnight UTC on that day, so it shows as the same date anywhere.",
  })
  public birthday!: Date | null;

  @Field(() => Date, {
    nullable: true,
    description:
      "As midnight UTC on that day, so it shows as the same date anywhere.",
  })
  public deathday!: Date | null;

  @Field(() => String, { nullable: true })
  public placeOfBirth!: string | null;

  @Field(() => String, { nullable: true })
  public profileUrl!: string | null;

  @Field(() => [String], {
    description:
      "Backdrops of up to five movies and shows they're best known for, best first: their parts with the most votes on TMDB, leaving out appearances as themselves, guest spots on shows, small parts in movies and work outside what they're known for.",
  })
  public backdropUrls!: string[];

  @Field(() => String, {
    nullable: true,
    description: "What they're best known for, like Acting or Directing.",
  })
  public knownForDepartment!: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      "What they're best known as, like Actress, Director or Writer. Departments without one word for what they do, like Sound, keep their name.",
  })
  public profession!: string | null;

  @Field(() => String, { nullable: true })
  public imdbId!: string | null;

  /** The person's own TMDB lookup, with their credits */
  public details!: PersonDetails;
}
