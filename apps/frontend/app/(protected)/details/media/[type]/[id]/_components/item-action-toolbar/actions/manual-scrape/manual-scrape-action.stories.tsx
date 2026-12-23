import { HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";
import { expect, mocked, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { api } from "#mocks/graphql.ts";

import { addForManualScrape } from "./_actions/add-for-manual-scrape.action.ts";
import { addMagnetRelease } from "./_actions/add-magnet-release.action.ts";
import { rescrapeReleases } from "./_actions/rescrape-releases.action.ts";
import { startManualScrapeFromMagnet } from "./_actions/start-manual-scrape-from-magnet.action.ts";
import { startManualScrape } from "./_actions/start-manual-scrape.action.ts";
import { unblacklistRelease } from "./_actions/unblacklist-release.action.ts";
import { GET_MANUAL_SCRAPE_FILES } from "./_queries/get-manual-scrape-files.query.ts";
import { GET_MANUAL_SCRAPE_RELEASES } from "./_queries/get-manual-scrape-releases.query.ts";
import { ON_MANUAL_SCRAPE_PROGRESS } from "./_subscriptions/on-manual-scrape-progress.subscription.ts";
import { ManualScrapeAction } from "./manual-scrape-action.tsx";
import {
  blacklistedRelease,
  cachedRelease,
  currentRelease,
  manualScrapeReleases,
  rescrapedRelease,
  seasonFiles,
  seasonRelease,
} from "./manual-scrape.fixtures.ts";

import type { OnManualScrapeProgressSubscription } from "./_subscriptions/on-manual-scrape-progress.subscription.typegen.ts";
import type { StoryContext } from "@storybook/nextjs-vite";

const nameOf = ({ parsedData }: typeof currentRelease) =>
  String(parsedData["rawTitle"]);

const magnet = `magnet:?xt=urn:btih:${"ab".repeat(20)}&dn=Batman.Begins.2005.1080p.WEB-DL`;

/** A magnet link for the season pack whose files are in `seasonFiles` */
const seasonMagnet = `magnet:?xt=urn:btih:${"ab".repeat(20)}&dn=${nameOf(seasonRelease)}`;

/** The season added to the library for a manual scrape, in the stories of one that wasn't there */
const addedItemId = "8a4e1c2d-0b7f-4e3a-9c61-5d2f7b8e9a01";

/** What starting a manual scrape returns, to follow how it goes with */
const attemptId = "5c1f7a90-3d2e-4b8c-8f16-7e9d0a2b4c63";

/** Why a selected release couldn't be used, as Riven says it */
const failureReason =
  "TorBox couldn't find the release (404). Try it again later, or select another.";

type Progress = Omit<
  OnManualScrapeProgressSubscription["manualScrapeProgress"],
  "__typename"
>;

/** Riven getting the selected release, and how that went, if it's done */
const mockProgress = (outcome?: Progress) =>
  api.subscription(ON_MANUAL_SCRAPE_PROGRESS, ({ subscription }) => {
    if (subscription.variables.attemptId !== attemptId) {
      subscription.error([
        { message: `Invalid attempt: ${subscription.variables.attemptId}` },
      ]);

      return;
    }

    const updates: Progress[] = [
      { status: "IN_PROGRESS", failureReason: null },
      ...(outcome ? [outcome] : []),
    ];

    for (const progress of updates) {
      subscription.publish({
        data: {
          manualScrapeProgress: {
            __typename: "ManualScrapeProgress",
            ...progress,
          },
        },
      });
    }
  });

/**
 * Waits for the window to fade in: until it has, nothing in it counts as
 * visible
 */
async function waitForWindow(canvasElement: HTMLElement) {
  await waitFor(async () =>
    expect(
      within(canvasElement.ownerDocument.body).getByRole("dialog"),
    ).toBeVisible(),
  );
}

/** Opens the window, and asks for the releases */
async function showReleases({
  canvas,
  canvasElement,
  userEvent,
}: Pick<StoryContext, "canvas" | "canvasElement" | "userEvent">) {
  const body = within(canvasElement.ownerDocument.body);

  // The page can't be used until a window that was open has faded out
  await userEvent.click(
    await canvas.findByRole("button", { name: "Manual Scrape" }),
  );
  await waitForWindow(canvasElement);
  await userEvent.click(
    await body.findByRole("button", { name: "Show releases" }),
  );

  await body.findByText(nameOf(currentRelease));
}

/** Selects the cached release in the list */
async function selectRelease({
  canvasElement,
  userEvent,
}: Pick<StoryContext, "canvasElement" | "userEvent">) {
  await userEvent.click(
    within(canvasElement.ownerDocument.body).getByRole("button", {
      name: "Select",
      description: nameOf(cachedRelease),
    }),
  );
}

/** The messages at the bottom of the page that aren't on their way out */
const messagesIn = (canvasElement: HTMLElement) =>
  within(
    within(canvasElement.ownerDocument.body).getByRole("region", {
      name: /^Notifications/u,
    }),
  )
    .queryAllByRole("listitem")
    .filter(({ dataset }) => dataset["removed"] !== "true");

/** The one message at the bottom of the page */
async function findMessage(canvasElement: HTMLElement) {
  return waitFor(() => {
    const [message] = messagesIn(canvasElement);

    if (!message) {
      throw new Error("There's no message");
    }

    return message;
  });
}

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / ManualScrapeAction",
  component: ManualScrapeAction,
  args: {
    mediaItemId: "3f0c2b9e-6a41-4d6b-9a57-2f1d8c7e5b10",
    title: "Batman Begins",
    mediaType: "movie",
  },
  beforeEach({ msw }) {
    // The list is loaded again after an unblacklisting or a re-scrape, which
    // took the release off the blacklist and found one more
    let requests = 0;

    msw.use(
      mockProgress(),
      api.query(GET_MANUAL_SCRAPE_RELEASES, () => {
        requests += 1;

        return HttpResponse.json({
          data: {
            manualScrapeReleases:
              requests === 1
                ? manualScrapeReleases
                : [
                    ...manualScrapeReleases.map((release) =>
                      Object.assign(structuredClone(release), {
                        isBlacklisted: false,
                      }),
                    ),
                    rescrapedRelease,
                  ],
          },
        });
      }),
    );

    mocked(startManualScrape).mockResolvedValue({ data: { attemptId } });
    mocked(startManualScrapeFromMagnet).mockResolvedValue({
      data: { attemptId },
    });
    mocked(unblacklistRelease).mockResolvedValue({ data: { success: true } });
    mocked(rescrapeReleases).mockResolvedValue({
      data: { foundCount: 3, fittingCount: 2, newCount: 1 },
    });
    mocked(addForManualScrape).mockResolvedValue({
      data: { mediaItemId: addedItemId },
    });
    mocked(addMagnetRelease).mockResolvedValue({
      data: { infoHash: "ab".repeat(20) },
    });
  },
});

/** The button in the item's toolbar. */
export const Closed = meta.story();

Closed.test("Opens on the toolbar's button", async ({ canvas }) => {
  await expect(
    canvas.getByRole("button", { name: "Manual Scrape" }),
  ).toBeVisible();
});

/** The dialog as it opens: a magnet link to paste, or the releases to ask for. */
export const Open = meta.story({
  async play({ canvas, canvasElement, userEvent }) {
    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);

    await within(canvasElement.ownerDocument.body).findByRole("button", {
      name: "Show releases",
    });
  },
});

Open.test(
  "Doesn't load the releases until they're asked for",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await expect(
      body.queryByRole("status", { name: "Loading the releases" }),
    ).not.toBeInTheDocument();
    await expect(
      body.queryByText(nameOf(currentRelease)),
    ).not.toBeInTheDocument();
  },
);

Open.test("Uses a magnet link", async ({ args, canvasElement, userEvent }) => {
  const body = within(canvasElement.ownerDocument.body);

  await userEvent.type(
    body.getByRole("textbox", { name: "Magnet link" }),
    magnet,
  );
  await userEvent.click(body.getByRole("button", { name: "Use magnet" }));

  await expect(mocked(startManualScrapeFromMagnet)).toHaveBeenCalledWith({
    mediaItemId: args.mediaItemId,
    magnet,
  });
  await waitFor(async () =>
    expect(body.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  await expect(await body.findByText("Getting release…")).toBeVisible();
});

/** The releases Riven has for the item, once asked for. */
export const ReleasesShown = meta.story({
  name: "Releases shown",
  play: showReleases,
});

ReleasesShown.test(
  "Shows the releases that can be selected, and keeps the rest for Show all",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await expect(body.getByText(nameOf(cachedRelease))).toBeVisible();
    await expect(
      body.queryByText(nameOf(blacklistedRelease)),
    ).not.toBeInTheDocument();
    await expect(body.getByText("Showing 2 of 4 releases")).toBeVisible();
    await expect(
      body.queryByRole("button", { name: "Show releases" }),
    ).not.toBeInTheDocument();
  },
);

ReleasesShown.test(
  "Selects a release, closes, and says Riven is getting it",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await selectRelease({ canvasElement, userEvent });

    await expect(mocked(startManualScrape)).toHaveBeenCalledWith({
      mediaItemId: args.mediaItemId,
      infoHash: cachedRelease.stream.infoHash,
    });
    await waitFor(async () =>
      expect(body.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    const message = within(await findMessage(canvasElement));

    await expect(message.getByText("Getting release…")).toBeVisible();
    await expect(message.getByText(args.title)).toBeVisible();

    // It can be closed, as it stays for as long as it takes
    await userEvent.click(message.getByRole("button", { name: "Close toast" }));
    await waitFor(async () =>
      expect(body.queryByText("Getting release…")).not.toBeInTheDocument(),
    );
  },
);

/** The selected release is in: the message about getting it says so. */
export const ReleaseIn = meta.story({
  name: "Release in",
  beforeEach({ msw }) {
    msw.use(mockProgress({ status: "SUCCEEDED", failureReason: null }));
  },
  async play(context) {
    const { canvasElement } = context;

    await showReleases(context);
    await selectRelease(context);

    await within(canvasElement.ownerDocument.body).findByText(
      'Got the release for "Batman Begins"',
    );
  },
});

ReleaseIn.test(
  "Turns the one message into how it went",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await expect(
      body.getByText('Got the release for "Batman Begins"'),
    ).toBeVisible();
    await expect(body.queryByText("Getting release…")).not.toBeInTheDocument();
    await expect(messagesIn(canvasElement)).toHaveLength(1);
  },
);

/** The selected release couldn't be used: the message says why. */
export const ReleaseFailed = meta.story({
  name: "Release failed",
  beforeEach({ msw }) {
    msw.use(mockProgress({ status: "FAILED", failureReason }));
  },
  async play(context) {
    const { canvasElement } = context;

    await showReleases(context);
    await selectRelease(context);

    await within(canvasElement.ownerDocument.body).findByText(failureReason);
  },
});

ReleaseFailed.test("Says why", async ({ canvasElement }) => {
  const message = within(await findMessage(canvasElement));

  await expect(
    message.getByText('Couldn\'t get the release for "Batman Begins"'),
  ).toBeVisible();
  await expect(message.getByText(failureReason)).toBeVisible();
  await expect(messagesIn(canvasElement)).toHaveLength(1);
});

ReleaseFailed.test(
  "Is about the next release selected for the item from then on",
  async ({ canvas, canvasElement, msw, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    msw.use(mockProgress({ status: "SUCCEEDED", failureReason: null }));

    await showReleases({ canvas, canvasElement, userEvent });
    await selectRelease({ canvasElement, userEvent });

    await expect(
      await body.findByText('Got the release for "Batman Begins"'),
    ).toBeVisible();
    await expect(body.queryByText(failureReason)).not.toBeInTheDocument();
    await expect(messagesIn(canvasElement)).toHaveLength(1);
  },
);

/** Something else took the selected release's place, like one selected in another tab. */
export const ReleaseStopped = meta.story({
  name: "Release stopped",
  beforeEach({ msw }) {
    msw.use(mockProgress({ status: "STOPPED", failureReason: null }));
  },
  async play(context) {
    const { canvasElement } = context;

    await showReleases(context);
    await selectRelease(context);

    await within(canvasElement.ownerDocument.body).findByText(
      'Stopped getting the release for "Batman Begins"',
    );
  },
});

/** The live connection is down, so how it goes can't be shown. */
export const ReleaseNotFollowed = meta.story({
  name: "Release not followed",
  beforeEach({ msw }) {
    msw.use(
      api.subscription(ON_MANUAL_SCRAPE_PROGRESS, ({ subscription }) => {
        subscription.error([{ message: "Can't follow it" }]);
      }),
    );
  },
  async play(context) {
    const { canvasElement } = context;

    await showReleases(context);
    await selectRelease(context);

    await within(canvasElement.ownerDocument.body).findByText(
      'Riven is getting the release for "Batman Begins"',
    );
  },
});

ReleasesShown.test(
  "Takes a release off the blacklist and loads the list again",
  async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(body.getByRole("switch", { name: "Show all" }));
    await userEvent.click(body.getByRole("button", { name: "Unblacklist" }));

    await expect(mocked(unblacklistRelease)).toHaveBeenCalledWith({
      infoHash: blacklistedRelease.stream.infoHash,
    });
    await waitFor(async () =>
      expect(body.queryByText("Blacklisted")).not.toBeInTheDocument(),
    );
    await expect(body.getByRole("dialog")).toBeVisible();
    await expect(mocked(startManualScrape)).not.toHaveBeenCalled();
  },
);

ReleasesShown.test(
  "Re-scrapes, says how many releases are new, and loads the list again",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(body.getByRole("button", { name: "Re-scrape" }));

    await expect(mocked(rescrapeReleases)).toHaveBeenCalledWith({
      mediaItemId: args.mediaItemId,
    });
    await expect(await body.findByText("Found 1 new release.")).toBeVisible();
    await expect(await body.findByText(nameOf(rescrapedRelease))).toBeVisible();
  },
);

ReleasesShown.test(
  "Says when a re-scrape fails, and keeps the list",
  async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    mocked(rescrapeReleases).mockResolvedValueOnce({
      serverError: "Something went wrong",
    });

    await userEvent.click(body.getByRole("button", { name: "Re-scrape" }));

    await expect(
      await body.findByText("Couldn't scrape the releases"),
    ).toBeVisible();
    await expect(body.getByText(nameOf(currentRelease))).toBeVisible();
  },
);

/** Riven refused the pasted magnet link, and says why below it. */
export const MagnetRefused = meta.story({
  beforeEach() {
    mocked(startManualScrapeFromMagnet).mockResolvedValue({
      validationErrors: {
        magnet: {
          _errors: ["The magnet link doesn't have a BitTorrent info hash"],
        },
      },
    });
  },
  async play({ canvas, canvasElement, userEvent }) {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.type(
      await body.findByRole("textbox", { name: "Magnet link" }),
      "magnet:?dn=Batman+Begins",
    );
    await userEvent.click(body.getByRole("button", { name: "Use magnet" }));
  },
});

MagnetRefused.test(
  "Says why below the link, and stays open",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const input = body.getByRole("textbox", { name: "Magnet link" });

    await expect(input).toHaveAccessibleDescription(
      "The magnet link doesn't have a BitTorrent info hash",
    );
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(body.getByRole("dialog")).toBeVisible();
  },
);

MagnetRefused.test(
  "Clears the reason once the link is changed",
  async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const input = await body.findByRole("textbox", { name: "Magnet link" });

    await body.findByText(
      "The magnet link doesn't have a BitTorrent info hash",
    );
    await userEvent.type(input, "x");

    await expect(
      body.queryByText("The magnet link doesn't have a BitTorrent info hash"),
    ).not.toBeInTheDocument();
  },
);

/** The releases are still loading. */
export const Loading = meta.story({
  parameters: {
    // The request never settles, so the page never stays still for a snapshot
    snapshot: { enabled: false },
  },
  beforeEach({ msw }) {
    msw.use(
      api.query(GET_MANUAL_SCRAPE_RELEASES, async () => {
        await delay("infinite");

        return HttpResponse.json({ data: { manualScrapeReleases: [] } });
      }),
    );
  },
  async play({ canvas, canvasElement, userEvent }) {
    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("button", {
        name: "Show releases",
      }),
    );
  },
});

Loading.test("Shows where the releases will be", async ({ canvasElement }) => {
  const body = within(canvasElement.ownerDocument.body);

  // The dialog fades in
  await waitFor(async () =>
    expect(
      body.getByRole("status", { name: "Loading the releases" }),
    ).toBeVisible(),
  );
});

/** The releases couldn't be loaded. */
export const LoadError = meta.story({
  name: "Load error",
  beforeEach({ msw }) {
    msw.use(
      api.query(GET_MANUAL_SCRAPE_RELEASES, () =>
        HttpResponse.json({
          errors: [{ message: "Media item not found" }],
        }),
      ),
    );
  },
  async play({ canvas, canvasElement, userEvent }) {
    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("button", {
        name: "Show releases",
      }),
    );
  },
});

LoadError.test("Offers to try again", async ({ canvasElement }) => {
  const body = within(canvasElement.ownerDocument.body);

  // The dialog fades in
  await waitFor(async () =>
    expect(body.getByText("Couldn't load the releases")).toBeVisible(),
  );
  await expect(body.getByRole("button", { name: "Try Again" })).toBeVisible();
});

/**
 * An item that isn't in the library: it's added, paused, when its releases or
 * a magnet link are first wanted, so Riven doesn't look for it on its own.
 * Scrape adds it and asks the scrapers for its releases in one click.
 */
export const NotInLibrary = meta.story({
  name: "Not in library",
  args: {
    mediaItemId: undefined,
    addToLibrary: { type: "show", tvdbId: "79168", seasonNumber: 8 },
    title: "Friends: Season 8",
    mediaType: "season",
  },
  beforeEach({ msw }) {
    // An item that was just added has no releases until it's scraped, and the
    // files are those of the season pack in `seasonMagnet`
    let isScraped = false;

    mocked(rescrapeReleases).mockImplementation(() => {
      isScraped = true;

      return Promise.resolve({
        data: { foundCount: 1, fittingCount: 1, newCount: 1 },
      });
    });

    msw.use(
      api.query(GET_MANUAL_SCRAPE_RELEASES, () =>
        HttpResponse.json({
          data: { manualScrapeReleases: isScraped ? [seasonRelease] : [] },
        }),
      ),
      api.query(GET_MANUAL_SCRAPE_FILES, () =>
        HttpResponse.json({ data: { manualScrapeFiles: seasonFiles } }),
      ),
    );
  },
  async play({ canvas, canvasElement, userEvent }) {
    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);

    await within(canvasElement.ownerDocument.body).findByRole("button", {
      name: "Scrape",
    });
  },
});

NotInLibrary.test(
  "Says it isn't in the library, and adds nothing until asked",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    // The window fades in
    await waitFor(async () =>
      expect(
        body.getByText(
          /isn't in your library yet: doing either adds it, paused/u,
        ),
      ).toBeVisible(),
    );
    await expect(mocked(addForManualScrape)).not.toHaveBeenCalled();
  },
);

NotInLibrary.test(
  "Adds it, paused, and scrapes it, in one click",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(body.getByRole("button", { name: "Scrape" }));

    await expect(mocked(addForManualScrape)).toHaveBeenCalledOnce();
    await expect(mocked(addForManualScrape)).toHaveBeenCalledWith(
      args.addToLibrary,
    );
    await expect(mocked(rescrapeReleases)).toHaveBeenCalledOnce();
    await expect(mocked(rescrapeReleases)).toHaveBeenCalledWith({
      mediaItemId: addedItemId,
    });
    await expect(await body.findByText(nameOf(seasonRelease))).toBeVisible();
    await expect(body.getByRole("button", { name: "Re-scrape" })).toBeVisible();
  },
);

NotInLibrary.test(
  "Says when the scrapers found releases, but none of the whole season",
  async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    mocked(rescrapeReleases).mockResolvedValueOnce({
      data: { foundCount: 34, fittingCount: 0, newCount: 0 },
    });

    await userEvent.click(body.getByRole("button", { name: "Scrape" }));

    await expect(
      await body.findByText(
        "The scrapers found 34 releases, but none of the whole season. An episode's Manual Scrape finds its own.",
      ),
    ).toBeVisible();
    await expect(
      await body.findByText("Riven hasn't found any releases for this yet"),
    ).toBeVisible();
  },
);

NotInLibrary.test(
  "Adds it, paused, then adds the magnet link's release for its files",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.type(
      body.getByRole("textbox", { name: "Magnet link" }),
      seasonMagnet,
    );
    await userEvent.click(body.getByRole("button", { name: "Use magnet" }));

    await expect(mocked(addForManualScrape)).toHaveBeenCalledOnce();
    await expect(mocked(addForManualScrape)).toHaveBeenCalledWith(
      args.addToLibrary,
    );
    await expect(
      await body.findByRole("region", { name: "Files" }),
    ).toBeVisible();
    await expect(mocked(addMagnetRelease)).toHaveBeenCalledOnce();
    await expect(mocked(addMagnetRelease)).toHaveBeenCalledWith({
      mediaItemId: addedItemId,
      magnet: seasonMagnet,
    });
    await expect(mocked(startManualScrapeFromMagnet)).not.toHaveBeenCalled();
  },
);

/** The item is being added to the library, paused. */
export const Adding = meta.story({
  args: NotInLibrary.input.args,
  parameters: {
    // Adding never finishes, so the spinner never stays still for a snapshot
    snapshot: { enabled: false },
  },
  beforeEach() {
    mocked(addForManualScrape).mockImplementation(async () => {
      await delay("infinite");

      return { data: { mediaItemId: addedItemId } };
    });
  },
  async play({ canvas, canvasElement, userEvent }) {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.click(await body.findByRole("button", { name: "Scrape" }));
  },
});

Adding.test(
  "Says it's adding the item, and can't be used meanwhile",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    // The window fades in
    await waitFor(async () =>
      expect(
        body.getByText('Adding "Friends: Season 8" to your library, paused…'),
      ).toBeVisible(),
    );
    await expect(
      body.getByRole("button", { name: "Use magnet" }),
    ).toBeDisabled();
  },
);

/** Riven couldn't add the item, and says why. */
export const AddRefused = meta.story({
  args: NotInLibrary.input.args,
  beforeEach() {
    mocked(addForManualScrape).mockResolvedValue({
      validationErrors: { _errors: ["It's already in the library"] },
    });
  },
  async play({ canvas, canvasElement, userEvent }) {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.click(await body.findByRole("button", { name: "Scrape" }));
  },
});

AddRefused.test("Says why, and stays as it was", async ({ canvasElement }) => {
  const body = within(canvasElement.ownerDocument.body);

  await expect(
    await body.findByText('Couldn\'t add "Friends: Season 8" to your library'),
  ).toBeVisible();
  await expect(body.getByText("It's already in the library")).toBeVisible();
  await expect(body.getByRole("button", { name: "Scrape" })).toBeVisible();
  await expect(mocked(rescrapeReleases)).not.toHaveBeenCalled();
});

/** The scrapers are being asked for the releases of an item just added. */
export const FirstScrape = meta.story({
  name: "First scrape",
  args: NotInLibrary.input.args,
  parameters: {
    // The scrape never finishes, so the spinner never stays still for a snapshot
    snapshot: { enabled: false },
  },
  beforeEach({ msw }) {
    mocked(rescrapeReleases).mockImplementation(async () => {
      await delay("infinite");

      return { data: { foundCount: 0, fittingCount: 0, newCount: 0 } };
    });

    msw.use(
      api.query(GET_MANUAL_SCRAPE_RELEASES, () =>
        HttpResponse.json({ data: { manualScrapeReleases: [] } }),
      ),
    );
  },
  async play({ canvas, canvasElement, userEvent }) {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.click(await body.findByRole("button", { name: "Scrape" }));
  },
});

FirstScrape.test(
  "Says it's asking the scrapers, and can't scrape twice",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await expect(
      await body.findByText("Asking the scrapers for releases…"),
    ).toBeVisible();
    await expect(body.getByRole("button", { name: "Scrape" })).toBeDisabled();
  },
);

/**
 * A season's release, selected: its files are shown, mapped to episodes the
 * way Riven would, to check before it's downloaded.
 */
export const SeasonFiles = meta.story({
  name: "Season files",
  args: { title: "Friends: Season 8", mediaType: "season" },
  beforeEach({ msw }) {
    // The season's release, a BluRay pack, and Riven's files for it
    msw.use(
      api.query(GET_MANUAL_SCRAPE_RELEASES, () =>
        HttpResponse.json({ data: { manualScrapeReleases: [seasonRelease] } }),
      ),
      api.query(GET_MANUAL_SCRAPE_FILES, () =>
        HttpResponse.json({ data: { manualScrapeFiles: seasonFiles } }),
      ),
    );
  },
  async play({ canvas, canvasElement, userEvent }) {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.click(
      await body.findByRole("button", { name: "Show releases" }),
    );
    await userEvent.click(
      await body.findByRole("button", {
        name: "Select",
        description: nameOf(seasonRelease),
      }),
    );

    await body.findByRole("button", { name: "Accept" });
  },
});

SeasonFiles.test(
  "Shows the release's files in place of the list, without downloading it",
  async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await expect(body.getByRole("region", { name: "Files" })).toBeVisible();
    await expect(body.getByText(nameOf(seasonRelease))).toBeVisible();
    await expect(
      body.queryByRole("textbox", { name: "Magnet link" }),
    ).not.toBeInTheDocument();
    await expect(mocked(startManualScrape)).not.toHaveBeenCalled();
  },
);

SeasonFiles.test(
  "Downloads the release with its files as accepted",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(body.getByRole("button", { name: "Accept" }));

    await expect(mocked(startManualScrape)).toHaveBeenCalledOnce();
    await expect(mocked(startManualScrape)).toHaveBeenCalledWith({
      mediaItemId: args.mediaItemId,
      infoHash: seasonRelease.stream.infoHash,
      files: seasonFiles.files
        .filter(({ seasonNumber }) => seasonNumber !== null)
        .map(({ path, seasonNumber, episodeNumbers }) => ({
          path,
          seasonNumber,
          episodeNumbers,
        })),
    });
    await waitFor(async () =>
      expect(body.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  },
);

SeasonFiles.test(
  "Goes back to the releases on Cancel",
  async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(body.getByRole("button", { name: "Cancel" }));

    await expect(
      await body.findByRole("button", {
        name: "Select",
        description: nameOf(seasonRelease),
      }),
    ).toBeVisible();
    await expect(
      body.queryByRole("region", { name: "Files" }),
    ).not.toBeInTheDocument();
    await expect(mocked(startManualScrape)).not.toHaveBeenCalled();
  },
);

/** A season's magnet link: its release's files are shown before it's downloaded. */
export const SeasonMagnet = meta.story({
  name: "Season magnet",
  args: { title: "Friends: Season 8", mediaType: "season" },
  beforeEach({ msw }) {
    // Riven's files for the release: Friends season 8, from a BluRay pack
    msw.use(
      api.query(GET_MANUAL_SCRAPE_FILES, () =>
        HttpResponse.json({ data: { manualScrapeFiles: seasonFiles } }),
      ),
    );
  },
  async play({ canvas, canvasElement, userEvent }) {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await waitForWindow(canvasElement);
    await userEvent.type(
      await body.findByRole("textbox", { name: "Magnet link" }),
      seasonMagnet,
    );
    await userEvent.click(body.getByRole("button", { name: "Use magnet" }));

    await body.findByRole("button", { name: "Accept" });
  },
});

SeasonMagnet.test(
  "Adds the link's release, and shows its files under the name it gives",
  async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await expect(mocked(addMagnetRelease)).toHaveBeenCalledOnce();
    await expect(mocked(addMagnetRelease)).toHaveBeenCalledWith({
      mediaItemId: args.mediaItemId,
      magnet: seasonMagnet,
    });
    await expect(body.getByText(nameOf(seasonRelease))).toBeVisible();
    await expect(mocked(startManualScrapeFromMagnet)).not.toHaveBeenCalled();
  },
);
