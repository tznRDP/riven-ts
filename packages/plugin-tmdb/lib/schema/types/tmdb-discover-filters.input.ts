import { Field, Float, ID, InputType, Int } from "type-graphql";

import { TmdbDiscoverSort } from "../enums/discover-sort.enum.ts";

@InputType({
  description:
    "Narrows down what `tmdbDiscover` lists, and puts it in order. What's left out doesn't count.",
})
export class TmdbDiscoverFilters {
  @Field(() => [ID], {
    nullable: true,
    description: "Only those in all of the genres with these TMDB IDs.",
  })
  public genreIds?: string[] | null;

  @Field(() => ID, {
    nullable: true,
    description: "Only those from the studio with this TMDB ID.",
  })
  public studioId?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      "Only those made in this language, by its ISO 639-1 code, like `ja`.",
  })
  public language?: string | null;

  @Field(() => Boolean, {
    nullable: true,
    description: "Only those that haven't come out yet.",
  })
  public isUpcoming?: boolean | null;

  @Field(() => Int, {
    nullable: true,
    description: "Only those that came out in this year or later.",
  })
  public yearFrom?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: "Only those that came out in this year or earlier.",
  })
  public yearTo?: number | null;

  @Field(() => Float, {
    nullable: true,
    description:
      "Only those with at least this score from TMDB's users, out of 10.",
  })
  public minScore?: number | null;

  @Field(() => Int, {
    nullable: true,
    description:
      "Only those that at least this many of TMDB's users gave a score.",
  })
  public minVotes?: number | null;

  @Field(() => Int, {
    nullable: true,
    description:
      "Only those that at most this many of TMDB's users gave a score, for the lesser-known ones.",
  })
  public maxVotes?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: "Only those that run for at least this many minutes.",
  })
  public minRuntime?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: "Only those that run for at most this many minutes.",
  })
  public maxRuntime?: number | null;

  @Field(() => TmdbDiscoverSort.enum, {
    nullable: true,
    description:
      "What puts them in order. By how popular they are if left out.",
  })
  public sort?: TmdbDiscoverSort | null;
}
