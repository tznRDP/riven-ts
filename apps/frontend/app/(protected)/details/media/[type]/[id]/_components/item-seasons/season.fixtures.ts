import type { GetSeasonQuery } from "./_queries/get-season.query.typegen.ts";
import type { SeasonInLibraryFragment } from "./_queries/season-in-library.fragment.typegen.ts";
import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";

const episodes = [
  ["Welcome to the Playground", "2021-11-06T00:00:00.000Z"],
  ["Some Mysteries Are Better Left Unsolved", "2021-11-06T00:00:00.000Z"],
  ["The Base Violence Necessary for Change", "2021-11-06T00:00:00.000Z"],
  ["Happy Progress Day!", "2021-11-13T00:00:00.000Z"],
  ["Everybody Wants to Be My Enemy", "2021-11-13T00:00:00.000Z"],
  ["When These Walls Come Tumbling Down", "2021-11-13T00:00:00.000Z"],
  ["The Boy Savior", "2021-11-20T00:00:00.000Z"],
  ["Oil and Water", "2021-11-20T00:00:00.000Z"],
  ["The Monster You Created", "2021-11-20T00:00:00.000Z"],
] as const;

export const season = {
  __typename: "IndexerSeason",
  id: "1886658",
  number: 1,
  title: "Season 1",
  overview:
    "Raised in the undercity of Zaun, sisters Vi and Powder find themselves on opposite sides of a conflict between the city's haves and have-nots.",
  episodes: episodes.map(([title, airDate], index) => ({
    __typename: "IndexerEpisode",
    id: `episode-${String(index + 1)}`,
    number: index + 1,
    title,
    overview:
      "Two sisters fight on rival sides of a war between magic technologies and clashing convictions.",
    airDate,
    runtime: 40,
    posterUrl: null,
  })),
} as const satisfies NonNullable<GetSeasonQuery["tmdbItem"]["season"]>;

/** Every season's poster on the show's page, of which `season` is the first */
export const seasons = [
  {
    id: season.id,
    number: 1,
    posterUrl:
      "https://artworks.thetvdb.com/banners/v4/season/830385/posters/6187fabf54442.jpg",
    episodeCount: 9,
  },
  {
    id: "2033977",
    number: 2,
    posterUrl:
      "https://artworks.thetvdb.com/banners/v4/season/2033977/posters/6791509cb5fcd.jpg",
    episodeCount: 9,
  },
];

/** The second season, of three episodes that haven't aired yet */
export const upcomingSeason = {
  ...season,
  id: "2033977",
  number: 2,
  title: "Season 2",
  overview: null,
  episodes: season.episodes.slice(0, 3).map(({ id, number }) => ({
    __typename: "IndexerEpisode" as const,
    id: `season-2-${id}`,
    number,
    title: `Episode ${number.toString()}`,
    overview: null,
    airDate: null,
    runtime: null,
    posterUrl: null,
  })),
} satisfies NonNullable<GetSeasonQuery["tmdbItem"]["season"]>;

export const guestStars = [
  ["2119834", "Brett Tucker"],
  ["1236190", "Josh Keaton"],
  ["1213278", "Abraham Benrubi"],
].map(([id = "", name = ""]) => ({
  __typename: "CastMember" as const,
  id,
  name,
}));

export const manyGuestStars = Array.from({ length: 11 }, (_, index) => ({
  __typename: "CastMember" as const,
  id: `guest-${(index + 1).toString()}`,
  name: `Guest ${(index + 1).toString()}`,
}));

/** The release riven grabbed the season in */
export const seasonPack = {
  __typename: "Stream",
  infoHash: "9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b",
  parsedData: {
    rawTitle: "Arcane.S01.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
    resolution: "1080p",
    quality: "WEB-DL",
    codec: "avc",
    audio: ["DDP", "Atmos"],
    channels: ["5.1"],
    group: "FLUX",
    seasons: [1],
  },
} as const satisfies NonNullable<SeasonInLibraryFragment["activeStream"]>;

/** The file an episode got from `seasonPack` */
export const toEpisodeFileName = (number: number) =>
  `Arcane.S01E${number.toString().padStart(2, "0")}.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX.mkv`;

/** What Riven lets one do with a season or an episode in a state */
const toAvailableActions = (
  state: MediaItemState,
): SeasonInLibraryFragment["availableActions"] => [
  "reset",
  ...(state === "failed" ? (["retry"] as const) : []),
  ...(["completed", "failed", "paused", "unreleased"].includes(state)
    ? []
    : (["pause"] as const)),
  ...(state === "paused" ? (["resume"] as const) : []),
];

/**
 * The season in the library, with the state of each of its episodes in order.
 * Completed ones have a 2.1 GiB file from `seasonPack`, which the season is
 * from as well when all of them are.
 */
export function createSeasonInLibrary(
  state: MediaItemState,
  episodeStates: MediaItemState[],
): SeasonInLibraryFragment {
  return {
    __typename: "Season",
    id: "11111111-1111-4111-8111-111111111111",
    number: season.number,
    isRequested: true,
    state,
    availableActions: toAvailableActions(state),
    activeStream: state === "completed" ? seasonPack : null,
    episodes: episodeStates.map((episodeState, index) => {
      const number = index + 1;
      const isCompleted = episodeState === "completed";

      return {
        __typename: "Episode",
        id: `22222222-2222-4222-8222-${number.toString().padStart(12, "0")}`,
        number,
        isRequested: true,
        state: episodeState,
        availableActions: toAvailableActions(episodeState),
        activeStream: isCompleted ? seasonPack : null,
        mediaEntries: isCompleted
          ? [
              {
                __typename: "MediaEntry",
                id: `episode-${number.toString()}-file`,
                originalFilename: toEpisodeFileName(number),
                provider: "torbox",
                fileSize: {
                  __typename: "FileSize",
                  size: Math.round(2.1 * 1024 ** 3),
                },
              },
            ]
          : [],
      };
    }),
  };
}
