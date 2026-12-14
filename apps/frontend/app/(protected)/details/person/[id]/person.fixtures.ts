import { journeyFixtures } from "@repo/util-e2e";

import { toCreditItems } from "./_components/person-credit-items.ts";

import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { GetMediaItemStatesQuery } from "#components/providers/media-item-states/_queries/get-media-item-states.query.typegen.ts";
import type { GetPersonQuery } from "./_queries/get-person.query.typegen.ts";

const {
  library: { show: libraryShow },
  mediaDetails: { unrequestedShow: showFixture },
} = journeyFixtures;

type Person = GetPersonQuery["tmdbPerson"];

type Credit = Person["cast"][number];

const [, vi] = showFixture.cast;

/**
 * A movie or show in someone's credits. Only Arcane has a poster the stories
 * keep a copy of, so the rest get a placeholder.
 */
const credit = (
  type: TopLevelMediaItemType,
  id: number,
  title: string,
  year: number,
  roles: string[],
  // Seeded by title, so each placeholder gets a colour of its own
  posterUrl = `https://picsum.photos/seed/${encodeURIComponent(title)}/300/450`,
): Credit => ({
  __typename: "TmdbPersonCredit",
  roles,
  item: {
    __typename: "TmdbIndexerData",
    id: id.toString(),
    title,
    posterUrl,
    type,
    year,
    isRequestable: true,
  },
});

const arcane = (roles: string[]) =>
  credit(
    "show",
    libraryShow.tvdbId,
    libraryShow.title,
    libraryShow.year,
    roles,
    libraryShow.posterUrl,
  );

/** A biography short enough to show whole */
export const shortBiography =
  "Hailee Steinfeld is an American actress and singer. Her first film role, as Mattie Ross in True Grit, earned her an Academy Award nomination for Best Supporting Actress. She went on to star in Ender's Game, The Edge of Seventeen and Bumblebee, voiced Gwen Stacy in the Spider-Verse films and Vi in Arcane, and played Kate Bishop in Hawkeye.";

/** A biography of several paragraphs, as TMDB's often are */
export const longBiography = [
  shortBiography,
  "Away from acting, she has released music, including the singles Love Myself and Starving.",
  "She also voiced Vi again in the second season of Arcane.",
  "More paragraphs like these, as TMDB's biographies often have.",
].join("\n\n");

/** Someone from the show's cast, who has acted in movies and shows and produced one */
export const haileeSteinfeld: Person = {
  __typename: "TmdbPerson",
  id: vi.tmdbId.toString(),
  name: vi.name,
  biography: shortBiography,
  birthday: "1996-12-11T00:00:00.000Z",
  deathday: null,
  placeOfBirth: "Los Angeles, California, USA",
  profileUrl:
    "https://artworks.thetvdb.com/banners/v4/actor/327453/photo/673b757403cbb.jpg",
  // Arcane's, then two backdrops the stories have copies of, standing in for her other parts
  backdropUrls: [
    "https://image.tmdb.org/t/p/original/sYXLeu5usz6yEz0k00FYvtEdodD.jpg",
    "https://image.tmdb.org/t/p/original/qVGpxnjrGlHaSTCqTQI6viBDSfp.jpg",
    "https://image.tmdb.org/t/p/original/1CIaRYKf3zg2Xyce1CSfCMg2Vfw.jpg",
  ],
  knownForDepartment: "Acting",
  profession: "Actress",
  imdbId: `nm${vi.tmdbId.toString()}`,
  castCount: 13,
  crewCount: 1,
  cast: [
    credit("movie", 1_500_201, "Sinners", 2025, ["Mary"]),
    credit("movie", 1_500_202, "Spider-Man: Across the Spider-Verse", 2023, [
      "Gwen Stacy / Spider-Woman (voice)",
    ]),
    credit("show", 1_500_203, "Hawkeye", 2021, ["Kate Bishop"]),
    arcane([`${vi.character} (voice)`]),
    credit("show", 1_500_204, "Dickinson", 2019, ["Emily Dickinson"]),
    credit("movie", 1_500_205, "Bumblebee", 2018, ["Charlie Watson"]),
    credit("movie", 1_500_206, "Spider-Man: Into the Spider-Verse", 2018, [
      "Gwen Stacy / Spider-Woman (voice)",
    ]),
    credit("movie", 1_500_207, "Pitch Perfect 3", 2017, ["Emily Junk"]),
    credit("movie", 1_500_208, "The Edge of Seventeen", 2016, [
      "Nadine Franklin",
    ]),
    credit("movie", 1_500_209, "Pitch Perfect 2", 2015, ["Emily Junk"]),
    credit("movie", 1_500_210, "Ender's Game", 2013, ["Petra Arkanian"]),
    credit("movie", 1_500_211, "Romeo & Juliet", 2013, ["Juliet Capulet"]),
    credit("movie", 1_500_212, "True Grit", 2010, ["Mattie Ross"]),
  ],
  crew: [credit("show", 1_500_204, "Dickinson", 2019, ["Executive Producer"])],
};

/** One of the show's creators, who has only worked behind the camera */
export const christianLinke: Person = {
  __typename: "TmdbPerson",
  id: "2140902",
  name: "Christian Linke",
  biography: null,
  birthday: null,
  deathday: null,
  placeOfBirth: null,
  profileUrl: null,
  backdropUrls: [
    "https://image.tmdb.org/t/p/original/sYXLeu5usz6yEz0k00FYvtEdodD.jpg",
  ],
  knownForDepartment: "Writing",
  profession: "Writer",
  imdbId: null,
  castCount: 0,
  crewCount: 1,
  cast: [],
  crew: [arcane(["Creator", "Writer", "Executive Producer"])],
};

/** What's already in the library: Arcane and a movie, completed, and a movie riven is still getting */
export const inLibrary: GetMediaItemStatesQuery["mediaItemsByExternalIds"] = [
  {
    __typename: "Show",
    id: "riven-show",
    type: "show",
    state: "completed",
    isRequested: true,
    primaryExternalId: libraryShow.tvdbId.toString(),
  },
  {
    __typename: "Movie",
    id: "riven-movie",
    type: "movie",
    state: "completed",
    isRequested: true,
    primaryExternalId: "1500202",
  },
  {
    __typename: "Movie",
    id: "riven-movie-2",
    type: "movie",
    state: "indexed",
    isRequested: true,
    primaryExternalId: "1500205",
  },
];

/** A person's credits as their page hands them to the credits section */
export const creditsOf = (person: Person) => ({
  cast: { count: person.castCount, firstPage: toCreditItems(person.cast) },
  crew: { count: person.crewCount, firstPage: toCreditItems(person.crew) },
});

/** The page after the first of someone's acting credits */
export const moreActing = [
  credit("movie", 1_500_213, "Begin Again", 2013, ["Violet Mulligan"]),
  credit("movie", 1_500_214, "Hateship Loveship", 2013, ["Sabitha"]),
];
