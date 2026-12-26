import {
  Parser,
  handlers as defaultHandlers,
  transforms,
} from "@viren070/parse-torrent-title";
import { merge } from "es-toolkit";
import z from "zod";

import { sceneHandlers } from "../parser/handlers/scene.handlers.ts";
import { trashHandlers } from "../parser/handlers/trash.handlers.ts";
import { ParsedDataSchema } from "../schemas.ts";
import { normaliseTitle } from "../shared/normalise.ts";
import { adultHandlers } from "./handlers/adult.handlers.ts";

import type { ParsedData } from "../schemas.ts";
import type { Handler, ParsedResult } from "@viren070/parse-torrent-title";

const yearPattern = String.raw`\b(?:19|20)\d{2}\b`;

/**
 * Restricts a channels handler to only match after the year (if the title contains one),
 * so that titles such as "M3GAN 2.0" are not mistaken for audio channels.
 */
function matchChannelsAfterYear(handler: Handler): Handler {
  if (!handler.pattern) {
    return handler;
  }

  const { source, flags } = handler.pattern;

  return {
    ...handler,
    pattern: new RegExp(
      String.raw`(?<=${yearPattern}.*|^(?!.*${yearPattern}).*)(?:${source})`,
      flags,
    ),
  };
}

/**
 * The channels handlers must run before the year handlers,
 * as the year is removed from the title once it has been parsed.
 */
const channelsHandlers = [
  {
    field: "channels",
    pattern: /\+?2[.\s]0(?:x[2-4])?\b/iu,
    transform: transforms.toValueSet("2.0"),
    remove: true,
    keepMatching: true,
  },
  ...defaultHandlers.filter(({ field }) => field === "channels"),
].map(matchChannelsAfterYear);

/**
 * HDR10+ as some groups write it, which the default handlers miss: "HDR10P",
 * or "HDR10 Plus" with a separator ("HDR10.Plus").
 */
const hdr10PlusHandler: Handler = {
  field: "hdr",
  pattern: /\bHDR10(?:P|[ ._-]?Plus)\b/iu,
  transform: transforms.toValueSet("HDR10+"),
  remove: true,
  keepMatching: true,
};

/**
 * The default handlers, with HDR10+'s other spellings checked just before the
 * default HDR10+ handler, so the HDR values keep their usual order ("DV" first).
 */
const nonChannelsDefaultHandlers = defaultHandlers
  .filter(({ field }) => field !== "channels")
  .flatMap((handler) =>
    handler.field === "hdr" && handler.pattern?.test("HDR10Plus")
      ? [hdr10PlusHandler, handler]
      : [handler],
  );

/** Anime whose releases have the episode's number on its own, like "Naruto 85" */
const bareEpisodeAnimePattern = /One.*?Piece|Bleach|Naruto/u;

const parser = new Parser()
  .addHandlers(adultHandlers)
  .addHandlers(sceneHandlers)
  .addHandlers(trashHandlers)
  .addHandlers(channelsHandlers)
  .addHandlers([
    {
      field: "complete",
      pattern:
        /(?:\bthe\W)?(?:\bcomplete\b|\bfull\b|\ball\b)\b.*\b(?:series|seasons|collection|episodes|set|pack|movies)\b/iu,
      transform: transforms.toBoolean(),
      remove: true,
    },
  ])
  .addHandlers(nonChannelsDefaultHandlers)
  .addHandlers([
    {
      field: "episodes",
      process: (title, meta, result) => {
        if (bareEpisodeAnimePattern.test(title)) {
          if (result.has("episodes")) {
            return meta;
          }

          const episodePattern = /\b\d{1,4}\b/u;
          const matches = episodePattern.exec(title);

          if (matches) {
            meta.value = [Math.trunc(Number(matches[0]))];
            meta.mIndex = matches.index;
            meta.remove = true;
          }
        }

        return meta;
      },
    },
  ])
  .addHandlers([
    {
      field: "bitrate",
      pattern: /\b\d+[kmg]bps\b/iu,
      matchGroup: 1,
      remove: true,
      transform: transforms.toLowercase(),
    },
    {
      field: "site",
      pattern: /rarbg|torrentleech|(?:the)?piratebay/iu,
      remove: true,
    },
  ]);

/**
 * The parser replaces all dots with spaces in dot-separated titles,
 * which breaks up version-like numbers that are part of the title (e.g. "M3GAN.2.0" becomes "M3GAN 2 0").
 *
 * This restores any single-digit decimals (in the style of audio channels) that appeared in the raw title.
 */
function restoreDecimalNumbers(title: string, rawTitle: string) {
  return title.replaceAll(
    /\b(?<integer>\d) (?<fraction>\d)\b/gu,
    (match, integer: string, fraction: string) => {
      const decimal = `${integer}.${fraction}`;

      return rawTitle.includes(decimal) ? decimal : match;
    },
  );
}

/**
 * The default handlers can take the number a movie's title ends in for an episode ("Apollo.13.1995" becomes episode 13
 * of "Apollo"). When only a dot or a space separates it from the title in front and from the year behind, it's part of
 * the title. An episode has more than that, like "Show - 13 (1995)" or "Show E13".
 *
 * This restores the title, and leaves out the episode.
 */
function restoreTitleNumber(
  result: ParsedResult,
  rawTitle: string,
): ParsedResult {
  const { title, year, seasons = [], episodes = [] } = result;
  const [number] = episodes;

  if (
    !title ||
    !year ||
    number === undefined ||
    episodes.length > 1 ||
    seasons.length > 0 ||
    bareEpisodeAnimePattern.test(rawTitle)
  ) {
    return result;
  }

  const match = new RegExp(
    String.raw`(?<=[\p{L}\p{N}][ ._])0*${number.toString()}(?=[ ._][(\[]?${year}\b)`,
    "u",
  ).exec(rawTitle);

  if (
    !match ||
    !normaliseTitle(rawTitle.slice(0, match.index)).endsWith(
      normaliseTitle(title),
    )
  ) {
    return result;
  }

  return { ...result, title: `${title} ${match[0]}`, episodes: [] };
}

export function parse(rawTitle: string) {
  if (!rawTitle || typeof rawTitle !== "string") {
    throw new TypeError("The input title must be a non-empty string.");
  }

  const result = restoreTitleNumber(parser.parse(rawTitle), rawTitle);

  const parsedData = ParsedDataSchema.safeParse({
    ...result,
    title: result.title && restoreDecimalNumbers(result.title, rawTitle),
    rawTitle,
  });

  if (!parsedData.success) {
    parsedData.error.message = `Failed to parse ${rawTitle}: ${z.prettifyError(parsedData.error)}`;

    throw parsedData.error;
  }

  return parsedData.data;
}

/**
 * An experimental function that attempts to parse torrent data from an individual file's path within the torrent, rather than the overall torrent title.
 *
 * @param filePath The file path to parse, e.g. /Season 01/Episode 01.mkv
 * @returns Parsed data extracted from the file path parts, e.g. { seasons: [1], episodes: [1] }
 */
export function parseFilePath(filePath: string) {
  const parts = filePath.split("/").filter(Boolean);

  if (parts.length === 0) {
    throw new TypeError(
      "The input file path must contain at least one segment.",
    );
  }

  const parseData = {} as ParsedData;

  for (const part of parts) {
    try {
      merge(parseData, parse(part));
    } catch {
      // Continue to next part
    }
  }

  const parsedData = ParsedDataSchema.safeParse({
    ...parseData,
    rawTitle: filePath,
  });

  if (!parsedData.success) {
    parsedData.error.message = `Failed to parse ${filePath}: ${z.prettifyError(parsedData.error)}`;

    throw parsedData.error;
  }

  return parsedData.data;
}
