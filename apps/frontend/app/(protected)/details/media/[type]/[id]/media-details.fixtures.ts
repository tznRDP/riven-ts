import { journeyFixtures } from "@repo/util-e2e";

import type { GetItemCastQuery } from "./_components/item-cast/_queries/get-item-cast.query.typegen.ts";
import type { GetItemRecommendationsQuery } from "./_components/item-recommendations/_queries/get-item-recommendations.query.typegen.ts";
import type { GetSimilarItemsQuery } from "./_components/similar-items/_queries/get-similar-items.query.typegen.ts";
import type { GetMediaItemQuery } from "./_queries/get-media-item.query.typegen.ts";
import type { MediaDetailsPage } from "./page.client.tsx";
import type { ComponentProps } from "react";

const { unrequestedMovie: movieFixture, unrequestedShow: showFixture } =
  journeyFixtures.mediaDetails;

type MediaDetailsData = ComponentProps<typeof MediaDetailsPage>["data"];

type Cast = NonNullable<GetItemCastQuery["tmdbItem"]["cast"]>;

type Recommendations =
  GetItemRecommendationsQuery["tmdbItem"]["recommendations"];

type SimilarItems = GetSimilarItemsQuery["tmdbItem"]["similarItems"];

/** A movie that hasn't been requested */
export const unrequestedMovie: MediaDetailsData = {
  id: "unrequested-movie",
  isRequestable: true,
  title: movieFixture.title,
  overview: movieFixture.overview,
  backdropUrl:
    "https://image.tmdb.org/t/p/original/qVGpxnjrGlHaSTCqTQI6viBDSfp.jpg",
  logo: {
    __typename: "ItemImage",
    aspectRatio: 1.22,
    height: 407,
    width: 500,
    url: "https://image.tmdb.org/t/p/w500/nxUlI9IPiieWnzHviapG0akZkz8.png",
  },
  posterUrl: "https://image.tmdb.org/t/p/w300/9E2y5Q7WlCVNEhP5GiVTjhEhx1o.jpg",
  trailer: {
    __typename: "Trailer",
    id: "trailer-1",
    name: "Trailer 1",
    site: "YouTube",
    key: "abcd1234",
    url: "https://www.youtube.com/watch?v=abcd1234",
  },
  year: movieFixture.year,
  runtime: "150 minutes",
  language: "en",
  certification: "R",
  type: "movie",
  genres: [
    {
      __typename: "Genre",
      id: "27",
      name: "Horror",
    },
    {
      __typename: "Genre",
      id: "53",
      name: "Thriller",
    },
    {
      __typename: "Genre",
      id: "18",
      name: "Drama",
    },
  ],
  ratings: {
    __typename: "Ratings",
    rottenTomatoes: {
      __typename: "Rating",
      logo: "rottentomatoes_certified_fresh.svg",
      score: "85%",
      url: "https://www.rottentomatoes.com/m/it_2017",
    },
    rottenTomatoesAudience: {
      __typename: "Rating",
      logo: "rottentomatoes_audience_fresh.svg",
      score: "84%",
      url: "https://www.rottentomatoes.com/m/it_2017",
    },
  },
  // The API also sends limited and TV releases, which More Details leaves out
  releaseDates: [
    {
      __typename: "TmdbReleaseDate",
      type: "limited_theatrical",
      date: "2026-10-16T00:00:00.000Z",
    },
    {
      __typename: "TmdbReleaseDate",
      type: "theatrical",
      date: "2026-10-23T00:00:00.000Z",
    },
    {
      __typename: "TmdbReleaseDate",
      type: "digital",
      date: "2026-12-08T00:00:00.000Z",
    },
    {
      __typename: "TmdbReleaseDate",
      type: "physical",
      date: "2027-01-12T00:00:00.000Z",
    },
    {
      __typename: "TmdbReleaseDate",
      type: "tv",
      date: "2027-06-01T00:00:00.000Z",
    },
  ],
  collection: {
    __typename: "TmdbCollection",
    id: "477208",
    name: "It Collection",
    backdropUrl:
      "https://image.tmdb.org/t/p/original/qVGpxnjrGlHaSTCqTQI6viBDSfp.jpg",
  },
  directors: [
    { __typename: "TmdbPersonRef", id: "1500004", name: "Andy Muschietti" },
  ],
  status: "released",
  budget: 35_000_000,
  revenue: 719_766_009,
  productionCompanies: [
    {
      __typename: "ProductionCompany",
      id: "12",
      logoPath: "/2ycs64eqV5rqKYHyQK0GVoKGvfX.png",
      name: "New Line Cinema",
      originCountry: "US",
    },
    {
      __typename: "ProductionCompany",
      id: "829",
      logoPath: "/iJo9zP5QCKyBsmKSOcvXd6UDNih.png",
      name: "Vertigo Entertainment",
      originCountry: "US",
    },
    {
      __typename: "ProductionCompany",
      id: "2723",
      logoPath: "/rB0dyszYRRR3SAG1tfNRzXoYDYq.png",
      name: "Lin Pictures",
      originCountry: "US",
    },
    {
      __typename: "ProductionCompany",
      id: "87671",
      logoPath: "/kEEGB5Z2XLYeR3AMt3Qds7vMnvM.png",
      name: "KatzSmith Productions",
      originCountry: "US",
    },
  ],
  homepage: "https://example.com",
  imdbId: "tt1234567",
  originCountry: ["US"],
  mediaItem: null,
};

/** A movie that goes by another title where it's from, written in other letters */
export const foreignMovie: MediaDetailsData = {
  ...unrequestedMovie,
  id: "foreign-movie",
  title: "The Medium",
  originalTitle: "ร่างทรง",
  romanisedOriginalTitle: "Rang Zong",
  overview:
    "A film crew follows a shaman in the north of Thailand, whose niece starts to act as if something has taken hold of her.",
  backdropUrl: null,
  posterUrl: null,
  logo: null,
  trailer: null,
  year: 2021,
  runtime: "131 minutes",
  language: "th",
  originCountry: ["TH"],
  genres: [
    {
      __typename: "Genre",
      id: "27",
      name: "Horror",
    },
    {
      __typename: "Genre",
      id: "9648",
      name: "Mystery",
    },
  ],
  releaseDates: [
    {
      __typename: "TmdbReleaseDate",
      type: "theatrical",
      date: "2021-10-06T00:00:00.000Z",
    },
  ],
  collection: null,
  directors: [
    {
      __typename: "TmdbPersonRef",
      id: "1500005",
      name: "Banjong Pisanthanakun",
    },
  ],
  budget: 0,
  revenue: 0,
  productionCompanies: [
    {
      __typename: "ProductionCompany",
      id: "8450",
      logoPath: null,
      name: "Jor Kwang Films",
      originCountry: "TH",
    },
    {
      __typename: "ProductionCompany",
      id: "3491",
      logoPath: null,
      name: "Showbox",
      originCountry: "KR",
    },
  ],
};

/** A show that hasn't been requested */
export const unrequestedShow: MediaDetailsData = {
  id: "unrequested-show",
  isRequestable: true,
  title: showFixture.title,
  overview: showFixture.overview,
  backdropUrl:
    "https://image.tmdb.org/t/p/original/sYXLeu5usz6yEz0k00FYvtEdodD.jpg",
  logo: null,
  posterUrl: "https://image.tmdb.org/t/p/w300/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg",
  trailer: {
    __typename: "Trailer",
    id: "trailer-1",
    name: "Trailer 1",
    site: "YouTube",
    key: "abcd1234",
    url: "https://www.youtube.com/watch?v=abcd1234",
  },
  year: showFixture.year,
  runtime: "",
  language: "en",
  certification: "R",
  type: "show",
  genres: [
    {
      __typename: "Genre",
      id: "10759",
      name: "Action",
    },
  ],
  ratings: {
    __typename: "Ratings",
    // Too few critics have reviewed some shows for a score
    rottenTomatoes: null,
    rottenTomatoesAudience: {
      __typename: "Rating",
      logo: "rottentomatoes_audience_fresh.svg",
      score: "96%",
      url: "https://www.rottentomatoes.com/tv/arcane_league_of_legends",
    },
  },
  releaseDates: [],
  status: "released",
  budget: 35_000_000,
  revenue: 719_766_009,
  productionCompanies: [
    {
      __typename: "ProductionCompany",
      id: "12",
      logoPath: "/2ycs64eqV5rqKYHyQK0GVoKGvfX.png",
      name: "New Line Cinema",
      originCountry: "US",
    },
    {
      __typename: "ProductionCompany",
      id: "829",
      logoPath: "/iJo9zP5QCKyBsmKSOcvXd6UDNih.png",
      name: "Vertigo Entertainment",
      originCountry: "US",
    },
    {
      __typename: "ProductionCompany",
      id: "2723",
      logoPath: "/rB0dyszYRRR3SAG1tfNRzXoYDYq.png",
      name: "Lin Pictures",
      originCountry: "US",
    },
    {
      __typename: "ProductionCompany",
      id: "87671",
      logoPath: "/kEEGB5Z2XLYeR3AMt3Qds7vMnvM.png",
      name: "KatzSmith Productions",
      originCountry: "US",
    },
  ],
  homepage: "https://example.com",
  imdbId: "tt1234567",
  originCountry: ["US"],
  showStatus: "Ended",
  firstAirDate: "2021-11-06T00:00:00.000Z",
  lastAirDate: "2024-11-23T00:00:00.000Z",
  nextEpisode: null,
  networks: [{ __typename: "TmdbNetwork", id: "213", name: "Netflix" }],
  createdBy: [
    { __typename: "TmdbPersonRef", id: "2140902", name: "Christian Linke" },
    { __typename: "TmdbPersonRef", id: "2140903", name: "Alex Yee" },
  ],
  mediaItem: null,
};

type MediaItemSource = Pick<
  NonNullable<GetMediaItemQuery["tmdbItem"]["mediaItem"]>,
  "activeStream" | "mediaEntries"
>;

/** The file riven pulled for the movie, and the release it came from */
export const movieSource: MediaItemSource = {
  activeStream: {
    __typename: "Stream",
    infoHash: "5c3f0e1b9e0b2e1d4c7a9f8e6d5c4b3a2f1e0d9c",
    parsedData: {
      rawTitle: "It.2017.2160p.UHD.BluRay.REMUX.HDR.HEVC.Atmos-EPSiLON",
      resolution: "2160p",
      quality: "BluRay REMUX",
      codec: "hevc",
      bitDepth: "10bit",
      hdr: ["HDR"],
      audio: ["TrueHD", "Atmos"],
      channels: ["7.1"],
      group: "EPSiLON",
    },
  },
  mediaEntries: [
    {
      __typename: "MediaEntry",
      id: "movie-file",
      originalFilename:
        "It.2017.2160p.UHD.BluRay.REMUX.HDR.HEVC.Atmos-EPSiLON.mkv",
      provider: "torbox",
      fileSize: { __typename: "FileSize", size: 58.3, units: "GiB" },
    },
  ],
};

/** The release riven grabbed the whole show in: both seasons, in one pack */
export const showPack: NonNullable<MediaItemSource["activeStream"]> = {
  __typename: "Stream",
  infoHash: "2b7e151628aed2a6abf7158809cf4f3c762e7160",
  parsedData: {
    rawTitle: "Arcane.S01-S02.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
    resolution: "1080p",
    quality: "WEB-DL",
    codec: "avc",
    audio: ["DDP", "Atmos"],
    channels: ["5.1"],
    group: "FLUX",
    seasons: [1, 2],
  },
};

export const movieCast: Cast = [
  {
    __typename: "CastMember",
    character: movieFixture.cast[0].character,
    id: movieFixture.cast[0].tmdbId.toString(),
    name: movieFixture.cast[0].name,
    profileUrl:
      "https://image.tmdb.org/t/p/w185/oR7ZJsOHMNFzM1HeugV4a4qCMSF.jpg",
  },
];

export const movieRecommendations: Recommendations = [
  {
    __typename: "TmdbIndexerData",
    id: "clown-in-a-cornfield",
    title: movieFixture.recommendation.title,
    posterUrl:
      "https://image.tmdb.org/t/p/w300/6ep6gw90TJ8bYvJC6hEDo8SxjoJ.jpg",
    type: "movie",
    year: 2023,
    isRequestable: true,
  },
];

export const movieSimilarItems: SimilarItems = [
  {
    __typename: "TmdbIndexerData",
    id: "it-chapter-2",
    title: movieFixture.similar.title,
    posterUrl:
      "https://image.tmdb.org/t/p/w300/zfE0R94v1E8cuKAerbskfD3VfUt.jpg",
    type: "movie",
    year: 2019,
    isRequestable: true,
  },
];

export const showCast: Cast = [
  {
    __typename: "CastMember",
    character: showFixture.cast[0].character,
    name: showFixture.cast[0].name,
    id: showFixture.cast[0].tmdbId.toString(),
    profileUrl:
      "https://artworks.thetvdb.com/banners/v4/actor/599610/photo/673af66279aeb.jpg",
  },
  {
    __typename: "CastMember",
    character: showFixture.cast[1].character,
    name: showFixture.cast[1].name,
    id: showFixture.cast[1].tmdbId.toString(),
    profileUrl:
      "https://artworks.thetvdb.com/banners/v4/actor/327453/photo/673b757403cbb.jpg",
  },
];
