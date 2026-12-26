import { HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";
import { expect, spyOn, waitFor, within } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { allowMotion } from "#.storybook/test-utils/allow-motion.ts";
import { api } from "#mocks/graphql.ts";
import { createHasPermissionHandler } from "#mocks/handlers/has-permission.handler.ts";
import { mockMutationWithIdEqualityCheck } from "#mocks/handlers/media-details.handler.ts";
import {
  countCompletedEpisodes,
  mockSeason,
} from "#mocks/handlers/season.handler.ts";

import { RETRY_ITEM } from "../item-action-toolbar/actions/retry-item/_mutations/retry-item.mutation.ts";
import { GET_SEASON } from "./_queries/get-season.query.ts";
import {
  createSeasonInLibrary,
  guestStars,
  manyGuestStars,
  season,
  seasons,
  toEpisodeFileName,
  upcomingSeason,
} from "./season.fixtures.ts";
import { ShowSeasons } from "./show-seasons.tsx";

import type { SeasonInLibraryFragment } from "./_queries/season-in-library.fragment.typegen.ts";
import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { StoryContext } from "@storybook/nextjs-vite";

//#region Helpers
type Canvas = StoryContext["canvas"];

const show = "/details/media/show/371028";

/** Starts a story at the address with a season or an episode open */
const at = (address: string) => ({
  nextjs: { navigation: { pathname: `${show}${address}` } },
});

const wideScreen = {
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
} as const;

/** The first season as the story that's running has it, for its tests to change */
let mockedSeason = mockSeason(season);

/** The address the story last went to: the browser's own belongs to the tests */
let currentAddress = "";

const useSeason = (
  { msw }: Pick<StoryContext, "msw">,
  options?: Parameters<typeof mockSeason>[1],
) => {
  mockedSeason = mockSeason(season, options);

  msw.use(...mockedSeason.handlers);
};

/** The season with nine episodes in the same state */
const seasonOf = (state: MediaItemState) =>
  createSeasonInLibrary(
    state,
    Array.from({ length: 9 }, () => state),
  );

/** A season in the library as the row of posters has it */
const toIndexedSeason = (mediaItem: SeasonInLibraryFragment) => ({
  ...mediaItem,
  completedEpisodeCount: countCompletedEpisodes(mediaItem),
});

const findSeason = async (canvas: Canvas, name: string) => {
  const heading = await canvas.findByRole("heading", { level: 2, name });
  const section = heading.closest("section");

  expect.assert(section);

  return within(section);
};

const findEpisode = async (canvas: Canvas, name: RegExp) => {
  const link = await canvas.findByRole("link", { name });
  const row = link.closest("li");

  expect.assert(row);

  return { link, row, episode: within(row) };
};
//#endregion

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / ShowSeasons",
  component: ShowSeasons,
  args: {
    showId: "371028",
    showTitle: "Arcane",
    seasons,
    indexedSeasons: [],
    locale: "en-GB",
  },
  parameters: at(""),
  decorators: [
    // The container the page lays its parts out by
    (Story) => (
      <div className="@container/details p-6">
        <Story />
      </div>
    ),
  ],
  beforeEach(context) {
    spyOn(globalThis.history, "replaceState").mockImplementation(
      (_data, _unused, url) => {
        currentAddress = String(url);
      },
    );

    context.msw.use(
      createHasPermissionHandler({ item: ["request", "reset", "retry"] }),
      ...mockSeason(upcomingSeason).handlers,
    );
    useSeason(context);
  },
});

//#region Seasons
export const NothingOpen = meta.story();

NothingOpen.test(
  "Links each season to the address with it open",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: /season 2/iu }),
    ).toHaveAttribute("href", `${show}/seasons/2`);
    await expect(
      canvas.queryByRole("heading", { level: 2 }),
    ).not.toBeInTheDocument();
  },
);

NothingOpen.test(
  "Opens a season under the posters, and closes it again",
  async ({ canvas, userEvent }) => {
    const poster = await canvas.findByRole("link", { name: /season 1/iu });

    await userEvent.click(poster);

    const openSeason = await findSeason(canvas, "Season 1");

    await expect(await openSeason.findAllByRole("listitem")).toHaveLength(9);
    await expect(poster).toHaveAttribute("aria-expanded", "true");
    await expect(poster).toHaveAttribute("href", show);
    await expect(currentAddress).toBe(`${show}/seasons/1`);

    await userEvent.click(poster);

    await waitFor(async () => {
      await expect(
        canvas.queryByRole("heading", { level: 2 }),
      ).not.toBeInTheDocument();
    });
    await expect(poster).toHaveAttribute("aria-expanded", "false");
    await expect(currentAddress).toBe(show);
  },
);

NothingOpen.test(
  "Opens another season in the place of the open one",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("link", { name: /season 1/iu }),
    );
    await findSeason(canvas, "Season 1");
    await userEvent.click(canvas.getByRole("link", { name: /season 2/iu }));

    const openSeason = await findSeason(canvas, "Season 2");

    await expect(await openSeason.findByText("3 episodes")).toBeVisible();
    await expect(openSeason.getAllByRole("listitem")).toHaveLength(3);
    await expect(
      canvas.queryByRole("heading", { level: 2, name: "Season 1" }),
    ).not.toBeInTheDocument();
  },
);

export const UnrequestedSeason = meta.story({ parameters: at("/seasons/1") });

UnrequestedSeason.test(
  "Shows the season that's in the address, and its episodes",
  async ({ canvas }) => {
    const openSeason = await findSeason(canvas, "Season 1");

    await expect(
      await openSeason.findByText("9 episodes • 2021"),
    ).toBeVisible();
    await expect(openSeason.getByText(season.overview)).toBeVisible();
    await expect(
      openSeason.getByRole("button", { name: "Request" }),
    ).toBeVisible();

    // The season's own state, and each episode's
    await expect(
      openSeason.getAllByRole("status", { name: "Unrequested" }),
    ).toHaveLength(10);
  },
);

UnrequestedSeason.test(
  "Offers a manual scrape of the season and of each episode, by their full names",
  async ({ canvas, canvasElement, userEvent }) => {
    const openSeason = await findSeason(canvas, "Season 1");
    const page = within(canvasElement.ownerDocument.body);

    const closeManualScrape = async (title: RegExp) => {
      await page.findByRole("dialog", { name: title });
      await userEvent.keyboard("{Escape}");
      await waitFor(async () => {
        await expect(page.queryByRole("dialog")).not.toBeInTheDocument();
      });
    };

    await userEvent.click(
      await openSeason.findByRole("button", { name: "Manual Scrape" }),
    );
    await closeManualScrape(/Arcane: Season 1/u);

    const { link, episode } = await findEpisode(canvas, /some mysteries/iu);

    await userEvent.click(link);
    await userEvent.click(
      episode.getByRole("button", { name: "Manual Scrape" }),
    );
    await closeManualScrape(
      /Arcane: S01E02 · Some Mysteries Are Better Left Unsolved/u,
    );
  },
);

UnrequestedSeason.test(
  "Shows the season's state once it's requested",
  async ({ canvas }) => {
    const openSeason = await findSeason(canvas, "Season 1");

    await openSeason.findByRole("button", { name: "Request" });

    mockedSeason.updateMediaItem(seasonOf("indexed"));

    await expect(
      await openSeason.findAllByRole("status", { name: "Indexed" }),
    ).toHaveLength(10);
    await expect(
      openSeason.queryByRole("button", { name: "Request" }),
    ).not.toBeInTheDocument();
  },
);

const episodeStates: MediaItemState[] = [
  "completed",
  "completed",
  "failed",
  "scraped",
  "indexed",
  "indexed",
  "indexed",
  "unreleased",
  "unreleased",
];

const partlyCompletedSeason = createSeasonInLibrary(
  "partially_completed",
  episodeStates,
);

export const PartiallyCompletedSeason = meta.story({
  args: { indexedSeasons: [toIndexedSeason(partlyCompletedSeason)] },
  parameters: at("/seasons/1"),
  beforeEach(context) {
    useSeason(context, { mediaItem: partlyCompletedSeason });
  },
});

PartiallyCompletedSeason.test(
  "Shows the season's state, and each episode's",
  async ({ canvas }) => {
    const openSeason = await findSeason(canvas, "Season 1");

    await expect(
      await openSeason.findAllByRole("status", { name: "Completed" }),
    ).toHaveLength(2);
    await expect(
      openSeason.getAllByRole("status", { name: "Indexed" }),
    ).toHaveLength(3);
    await expect(
      openSeason.getByRole("status", { name: "Partially Completed" }),
    ).toBeVisible();
  },
);

PartiallyCompletedSeason.test(
  "Follows the season and its episodes as they change",
  async ({ canvas }) => {
    const openSeason = await findSeason(canvas, "Season 1");

    await openSeason.findAllByRole("status", { name: "Completed" });
    await expect(
      canvas.getByRole("progressbar", {
        name: "Season 1 progress",
        value: { max: 9, now: 2 },
      }),
    ).toBeVisible();

    mockedSeason.updateMediaItem(seasonOf("completed"));

    // The season, its episodes, and the season's poster
    await waitFor(async () => {
      await expect(
        canvas.getAllByRole("status", { name: "Completed" }),
      ).toHaveLength(11);
    });
    await expect(
      canvas.getByRole("progressbar", {
        name: "Season 1 progress",
        value: { max: 9, now: 9 },
      }),
    ).toBeVisible();
  },
);

export const CompletedSeason = meta.story({
  args: { indexedSeasons: [toIndexedSeason(seasonOf("completed"))] },
  parameters: at("/seasons/1"),
  beforeEach(context) {
    useSeason(context, {
      mediaItem: seasonOf("completed"),
      guestStars: new Map([
        [2, guestStars],
        [4, manyGuestStars],
      ]),
    });
  },
});

CompletedSeason.test(
  "Shows the pack riven grabbed the season in",
  async ({ canvas }) => {
    const openSeason = await findSeason(canvas, "Season 1");

    await expect(
      await openSeason.findByText(
        "Arcane.S01.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
      ),
    ).toBeVisible();
    await expect(openSeason.getByText("18.9 GiB")).toBeVisible();
    await expect(
      openSeason.getByText("9 files · FLUX · via TorBox"),
    ).toBeVisible();
  },
);

export const CompletedSeasonOnWideScreen = CompletedSeason.extend(wideScreen);

CompletedSeasonOnWideScreen.test(
  "Shows the pack beside the season's overview",
  async ({ canvas }) => {
    const pack = await canvas.findByText("18.9 GiB");
    const overview = canvas.getByText(season.overview);

    await expect(pack.getBoundingClientRect().left).toBeGreaterThan(
      overview.getBoundingClientRect().right,
    );
  },
);

export const LoadingSeason = meta.story({
  // A snapshot waits for the page to finish loading, which it never does here
  tags: ["!snapshot"],
  parameters: at("/seasons/1"),
  beforeEach({ msw }) {
    msw.use(
      api.query(GET_SEASON, async () => {
        await delay("infinite");

        return HttpResponse.json({ errors: [{ message: "Never happens" }] });
      }),
    );
  },
});

LoadingSeason.test(
  "Leaves room for as many episodes as the season has",
  async ({ canvas, canvasElement }) => {
    await findSeason(canvas, "Season 1");

    await expect(canvasElement.querySelectorAll("[data-episode]")).toHaveLength(
      9,
    );
  },
);

export const SeasonFailsToLoad = meta.story({
  parameters: at("/seasons/1"),
  beforeEach({ msw }) {
    msw.use(
      api.query(GET_SEASON, () =>
        HttpResponse.json({ errors: [{ message: "TVDB is down" }] }),
      ),
    );
  },
});

SeasonFailsToLoad.test(
  "Says so, and leaves the posters as they are",
  async ({ canvas }) => {
    await expect(
      await canvas.findByText("Unable to load the season"),
    ).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Retry" })).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: /season 2/iu }),
    ).toBeVisible();
  },
);
//#endregion

//#region Episodes
CompletedSeason.test(
  "Says in a few words what file each episode has",
  async ({ canvas }) => {
    const { row } = await findEpisode(canvas, /oil and water/iu);

    await expect(row).toHaveTextContent("1080p·WEB-DL·2.1 GiB");
  },
);

CompletedSeason.test(
  "Opens an episode in its row, and closes it again",
  async ({ canvas, userEvent }) => {
    const { link, episode } = await findEpisode(canvas, /some mysteries/iu);

    await expect(link).toHaveAttribute("href", `${show}/seasons/1/episodes/2`);
    await userEvent.click(link);

    await expect(link).toHaveAttribute("aria-expanded", "true");
    await expect(link).toHaveAttribute("href", `${show}/seasons/1`);
    await expect(currentAddress).toBe(`${show}/seasons/1/episodes/2`);
    await expect(episode.getByRole("button", { name: "Reset" })).toBeVisible();
    await expect(episode.getByText(toEpisodeFileName(2))).toBeVisible();

    await userEvent.click(link);

    await expect(link).toHaveAttribute("aria-expanded", "false");
    await waitFor(async () => {
      await expect(
        episode.queryByRole("button", { name: "Reset" }),
      ).not.toBeInTheDocument();
    });
    await expect(episode.getByText(toEpisodeFileName(2))).not.toBeVisible();
    await expect(currentAddress).toBe(`${show}/seasons/1`);
  },
);

CompletedSeason.test(
  "Has one episode open at a time",
  async ({ canvas, userEvent }) => {
    const { link: second } = await findEpisode(canvas, /some mysteries/iu);
    const { link: third } = await findEpisode(canvas, /the base violence/iu);

    await userEvent.click(second);
    await userEvent.click(third);

    await expect(second).toHaveAttribute("aria-expanded", "false");
    await expect(third).toHaveAttribute("aria-expanded", "true");
  },
);

CompletedSeason.test(
  "Shows the rest of an episode's guest stars when asked",
  async ({ canvas, userEvent }) => {
    const { link, episode } = await findEpisode(canvas, /happy progress day/iu);

    await userEvent.click(link);

    const more = await episode.findByRole("button", { name: "+3 more" });

    await expect(
      episode.queryByRole("link", { name: "Guest 9" }),
    ).not.toBeInTheDocument();

    await userEvent.click(more);

    await expect(episode.getByRole("link", { name: "Guest 11" })).toBeVisible();
    await expect(more).not.toBeInTheDocument();
  },
);

CompletedSeason.test(
  "Leaves out the guest stars of an episode without any",
  async ({ canvas, userEvent }) => {
    const { link, episode } = await findEpisode(canvas, /oil and water/iu);

    await userEvent.click(link);

    await expect(episode.getByRole("button", { name: "Reset" })).toBeVisible();
    await expect(episode.queryByText("Guest stars")).not.toBeInTheDocument();
  },
);

export const OpenEpisode = CompletedSeason.extend({
  parameters: at("/seasons/1/episodes/2"),
});

OpenEpisode.test(
  "Shows the episode that's in the address",
  async ({ canvas }) => {
    const { link, episode } = await findEpisode(canvas, /some mysteries/iu);

    await expect(link).toHaveAttribute("aria-expanded", "true");
    await expect(episode.getByText("6 Nov 2021 • 40m")).toBeVisible();
    await expect(
      await episode.findByRole("link", { name: "Josh Keaton" }),
    ).toHaveAttribute("href", "/details/person/1236190");
    await expect(episode.getByText(toEpisodeFileName(2))).toBeVisible();
    await expect(episode.getByText("FLUX · via TorBox")).toBeVisible();
  },
);

OpenEpisode.test(
  "Shows the source file under the episode's text",
  async ({ canvas }) => {
    const { row } = await findEpisode(canvas, /some mysteries/iu);
    const source = row.querySelector("[data-part=source]");
    const overview = row.querySelector("[data-part=overview]");

    expect.assert(source && overview);

    await expect(source.getBoundingClientRect().top).toBeGreaterThan(
      overview.getBoundingClientRect().bottom,
    );
  },
);

export const OpenEpisodeOnWideScreen = OpenEpisode.extend(wideScreen);

OpenEpisodeOnWideScreen.test(
  "Shows the source file beside the episode's text",
  async ({ canvas }) => {
    const { row } = await findEpisode(canvas, /some mysteries/iu);
    const source = row.querySelector("[data-part=source]");
    const overview = row.querySelector("[data-part=overview]");

    expect.assert(source && overview);

    await expect(source.getBoundingClientRect().left).toBeGreaterThan(
      overview.getBoundingClientRect().right,
    );
  },
);

OpenEpisodeOnWideScreen.test(
  "Moves everything in an episode to its place in one go as it opens",
  async ({ canvas, userEvent }) => {
    allowMotion();

    const { link, row } = await findEpisode(canvas, /oil and water/iu);

    await userEvent.click(link);

    const moves = row
      .getAnimations({ subtree: true })
      .filter(({ effect }) => effect?.getTiming().duration === 560);
    const parts = moves.flatMap(({ effect }) =>
      effect instanceof KeyframeEffect && effect.target instanceof HTMLElement
        ? [effect.target.dataset["part"]]
        : [],
    );

    await expect(new Set(parts)).toStrictEqual(
      new Set([
        // Already there
        "picture",
        "title",
        "badge",
        "details",
        "overview",
        "chevron",
        // Unfolding from it
        "actions",
        "guests",
        "rule",
        "label",
        "path",
        "tag-0",
        "tag-1",
        "tag-2",
        "tag-3",
        "size",
        "meta",
        // Making way for it
        "dot-0",
        "dot-1",
      ]),
    );

    await Promise.all(moves.map(async ({ finished }) => finished));

    await expect(row.getAnimations({ subtree: true })).toHaveLength(0);
  },
);

export const OpenEpisodeOnPhone = OpenEpisode.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
});

OpenEpisodeOnPhone.test(
  "Shows the episode's text under its still",
  async ({ canvas }) => {
    const { link, row } = await findEpisode(canvas, /some mysteries/iu);
    const picture = row.querySelector("[data-part=picture]");

    expect.assert(picture);

    await expect(link.getBoundingClientRect().top).toBeGreaterThan(
      picture.getBoundingClientRect().bottom,
    );
  },
);

// Signed in as a user or manager, who riven doesn't show the releases to
export const OpenEpisodeForNonAdmin = OpenEpisode.extend({
  beforeEach(context) {
    useSeason(context, { mediaItem: seasonOf("completed"), asAdmin: false });
  },
});

OpenEpisodeForNonAdmin.test(
  "Shows the file without the release it came from",
  async ({ canvas }) => {
    const { episode } = await findEpisode(canvas, /some mysteries/iu);

    await expect(episode.getByText(toEpisodeFileName(2))).toBeVisible();
    await expect(episode.getByText("via TorBox")).toBeVisible();
    await expect(episode.queryByText("1080p")).not.toBeInTheDocument();
  },
);

export const FailedEpisode = PartiallyCompletedSeason.extend({
  parameters: at("/seasons/1/episodes/3"),
  beforeEach({ msw }) {
    const failedEpisode = partlyCompletedSeason.episodes.find(
      ({ number }) => number === 3,
    );

    expect.assert(failedEpisode);

    msw.use(
      mockMutationWithIdEqualityCheck(
        RETRY_ITEM,
        failedEpisode.id,
        {
          retryMediaItem: {
            __typename: "Episode",
            id: failedEpisode.id,
            state: "indexed",
          },
        },
        () => {
          mockedSeason.updateMediaItem(
            createSeasonInLibrary(
              "partially_completed",
              episodeStates.with(2, "indexed"),
            ),
          );
        },
      ),
    );
  },
});

FailedEpisode.test(
  "Retries the episode, and shows how that goes",
  async ({ canvas, canvasElement, userEvent }) => {
    const { episode } = await findEpisode(canvas, /the base violence/iu);

    await userEvent.click(episode.getByRole("button", { name: "Retry" }));

    const dialog = within(canvasElement.ownerDocument.body).getByRole(
      "alertdialog",
      { name: 'Retrying "The Base Violence Necessary for Change"' },
    );

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Retry" }),
    );

    await expect(
      await episode.findByRole("status", { name: "Indexed" }),
    ).toBeVisible();
    await expect(episode.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(
      episode.queryByRole("button", { name: "Retry" }),
    ).not.toBeInTheDocument();
  },
);
//#endregion
