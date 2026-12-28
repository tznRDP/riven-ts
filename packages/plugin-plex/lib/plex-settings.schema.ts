import { Duration } from "@repo/util-plugin-sdk/helpers/dates";

import z from "zod";

export const PlexSettings = z
  .object({
    plexToken: z
      .string()
      .min(1, "Plex Token is required")
      .describe(
        "Plex Token for accessing the Plex API. See https://support.plex.tv/articles/204059436-finding-an-authentication-token-x-plex-token/",
      )
      .meta({ secret: true }),
    plexServerUrl: z
      .url("Plex Server URL must be a valid URL")
      .describe("The URL of your Plex server, e.g., http://localhost:32400/"),
    plexLibraryPath: z
      .string()
      .min(1, "Plex Library Path is required")
      .describe(
        'The start of Plex library paths, e.g. "/mount" in "/mount/movies"',
      )
      .default("/mount"),
    removeReplacedVersions: z
      .boolean()
      .default(true)
      .describe(
        'Whether to remove the old version of a movie or episode from Plex after Riven replaced its file, once Plex has the new one. Plex otherwise keeps it as unavailable until its trash is emptied. Needs "Allow media deletion" to be on in Plex\'s library settings.',
      ),
    watchlistEnabled: z.boolean().default(false),
    rssUrls: z
      .array(
        z.url({
          protocol: /https/u,
          hostname: /rss.plex.tv/u,
        }),
      )
      .optional(),
    updateIntervalSeconds: z
      .int()
      .nonnegative()
      .nullable()
      .default(Duration.fromObject({ minutes: 1 }).as("seconds"))
      .describe("Interval in seconds to update content."),
  })
  .meta({ title: "Plex" });

export type PlexSettings = z.infer<typeof PlexSettings>;
