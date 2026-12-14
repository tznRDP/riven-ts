import { HttpResponse } from "msw/http";
import { expect, waitFor, within } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { GET_ITEM_SEASONS } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_queries/get-item-seasons.query.ts";
import { api } from "#mocks/graphql.ts";
import { createPackSourceHandler } from "#mocks/handlers/pack-source.handler.ts";
import { createSeasonStateHandlers } from "#mocks/handlers/season-state.handler.ts";

import { SeasonDetailsPage } from "./page.client.tsx";
import { episodeSource, season, show } from "./season.fixtures.ts";

import type { MockedSeasonState } from "#mocks/handlers/season-state.handler.ts";

const meta = preview.meta({
  title: "Pages / SeasonDetails",
  component: SeasonDetailsPage,
  args: {
    show,
    season,
  },
  beforeEach({ msw }) {
    msw.use(
      ...createSeasonStateHandlers(null),
      api.query(GET_ITEM_SEASONS, () =>
        HttpResponse.json({
          data: {
            tmdbItem: {
              __typename: "TmdbIndexerData",
              id: show.id,
              type: show.type,
              seasons: [season],
            },
          },
        }),
      ),
    );
  },
  async play({ canvas }) {
    // The page suspends until all of its server components (e.g. the item action toolbar) have loaded,
    // so wait for it before testing anything that loads after it
    await canvas.findByRole("heading", { level: 1 });
  },
});

export const Unrequested = meta.story();

Unrequested.test("Shows the season and its episodes", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("heading", { level: 1, name: "Season 1" }),
  ).toBeInTheDocument();

  await expect(canvas.getByText("9 episodes")).toBeInTheDocument();
  await expect(canvas.getByText(season.overview)).toBeInTheDocument();

  const episodeList = await canvas.findByRole("list");

  await expect(within(episodeList).getAllByRole("listitem")).toHaveLength(9);
});

Unrequested.test("Links back to the show", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: "Arcane" }),
  ).toHaveAttribute("href", "/details/media/show/371028");
});

Unrequested.test("Links each episode to its page", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: /the boy savior/iu }),
  ).toHaveAttribute("href", "/details/media/show/371028/seasons/1/episodes/7");
});

Unrequested.test(
  "Shows the season and episodes as unrequested",
  async ({ canvas }) => {
    const episodeList = await canvas.findByRole("list");

    await expect(
      within(episodeList).getAllByLabelText(/unrequested/iu),
    ).toHaveLength(9);
  },
);

const createIndexedSeasonState = (): MockedSeasonState => ({
  id: crypto.randomUUID(),
  number: season.number,
  isRequested: true,
  state: "partially_completed",
  episodes: new Map(
    season.episodes.map(({ number }) => [
      number,
      {
        id: crypto.randomUUID(),
        isRequested: true,
        state: number <= 3 ? "completed" : "indexed",
      },
    ]),
  ),
});

export const Indexed = meta.story({
  beforeEach({ msw }) {
    msw.use(...createSeasonStateHandlers(createIndexedSeasonState()));
  },
});

Indexed.test("Shows each episode's state", async ({ canvas }) => {
  await expect(
    await canvas.findAllByRole("status", { name: /^completed$/iu }),
  ).toHaveLength(3);

  await expect(
    canvas.getAllByRole("status", { name: /^indexed$/iu }),
  ).toHaveLength(6);
});

Indexed.test("Shows the season's state", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("status", { name: /partially completed/iu }),
  ).toBeInTheDocument();
});

export const EpisodeStateChanged = meta.story({
  beforeEach({ msw }) {
    msw.use(
      ...createSeasonStateHandlers(
        createIndexedSeasonState(),
        new Map([[4, "completed"]]),
      ),
    );
  },
});

EpisodeStateChanged.test(
  "Shows the latest episode states from the subscription",
  async ({ canvas }) => {
    await waitFor(async () => {
      await expect(
        canvas.getAllByRole("status", { name: /^completed$/iu }),
      ).toHaveLength(4);
    });
  },
);

/**
 * The elements on show: the page has a copy of the source for beside the
 * overview and one for under it, and hides one of them.
 */
const visible = (elements: HTMLElement[]) =>
  elements.filter((element) => element.checkVisibility());

const createCompletedSeasonState = (): MockedSeasonState => {
  const seasonState = createIndexedSeasonState();

  for (const episode of seasonState.episodes.values()) {
    episode.state = "completed";
  }

  return { ...seasonState, state: "completed" };
};

/**
 * The season as riven grabbed it in the pack from `episodeSource`, with a
 * 2.1 GiB file for each episode.
 */
const toSeasonPack = ({ id, episodes }: MockedSeasonState) => ({
  __typename: "Season" as const,
  id,
  activeStream: episodeSource.activeStream,
  episodes: [...episodes].map(([number, episode]) => ({
    __typename: "Episode" as const,
    id: episode.id,
    activeStream: episodeSource.activeStream,
    mediaEntries: [
      {
        __typename: "MediaEntry" as const,
        id: `episode-${number.toString()}-file`,
        fileSize: {
          __typename: "FileSize" as const,
          size: Math.round(2.1 * 1024 ** 3),
        },
        provider: "torbox",
      },
    ],
  })),
});

export const CompletedFromAPack = meta.story({
  beforeEach({ msw }) {
    const seasonState = createCompletedSeasonState();

    msw.use(...createSeasonStateHandlers(seasonState));
    msw.use(createPackSourceHandler([toSeasonPack(seasonState)]));
  },
});

CompletedFromAPack.test(
  "Shows the pack riven grabbed the season in",
  async ({ canvas }) => {
    // Retried, as the pack loads after the page
    await waitFor(async () => {
      await expect(
        visible(
          canvas.getAllByText(
            "Arcane.S01.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
          ),
        ),
      ).toHaveLength(1);
      await expect(visible(canvas.getAllByText("18.9 GiB"))).toHaveLength(1);
      await expect(
        visible(canvas.getAllByText("9 files · FLUX · via TorBox")),
      ).toHaveLength(1);
    });
  },
);

export const CompletedFromAPackOnWideScreen = CompletedFromAPack.extend({
  globals: {
    viewport: {
      value: "wide",
    },
  },
  parameters: {
    viewport: {
      options: {
        wide: {
          name: "Wide screen",
          styles: { width: "2560px", height: "1440px" },
          type: "desktop",
        },
      },
    },
  },
});

CompletedFromAPackOnWideScreen.test(
  "Shows the pack beside the overview, as an episode's file",
  async ({ canvas }) => {
    await waitFor(async () => {
      const [shown] = visible(
        canvas.getAllByText(
          "Arcane.S01.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
        ),
      );

      expect.assert(shown);

      const column = shown.closest("section");
      const title = canvas.getByRole("heading", { level: 1 });

      expect.assert(column);

      await expect(column.getBoundingClientRect().left).toBeGreaterThan(
        title.getBoundingClientRect().right,
      );
    });
  },
);
