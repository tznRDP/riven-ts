import { HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";
import { expect, mocked, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { api } from "#mocks/graphql.ts";

import { rescrapeReleases } from "./_actions/rescrape-releases.action.ts";
import { startManualScrapeFromMagnet } from "./_actions/start-manual-scrape-from-magnet.action.ts";
import { startManualScrape } from "./_actions/start-manual-scrape.action.ts";
import { unblacklistRelease } from "./_actions/unblacklist-release.action.ts";
import { GET_MANUAL_SCRAPE_RELEASES } from "./_queries/get-manual-scrape-releases.query.ts";
import { ManualScrapeAction } from "./manual-scrape-action.tsx";
import {
  blacklistedRelease,
  cachedRelease,
  currentRelease,
  manualScrapeReleases,
  rescrapedRelease,
} from "./manual-scrape.fixtures.ts";

const nameOf = ({ stream }: typeof currentRelease) =>
  String(stream.parsedData["rawTitle"]);

const magnet = `magnet:?xt=urn:btih:${"ab".repeat(20)}&dn=Batman.Begins.2005.1080p.WEB-DL`;

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / ManualScrapeAction",
  component: ManualScrapeAction,
  args: {
    mediaItemId: "3f0c2b9e-6a41-4d6b-9a57-2f1d8c7e5b10",
    title: "Batman Begins",
  },
  beforeEach({ msw }) {
    // The list is loaded again after an unblacklisting or a re-scrape, which
    // took the release off the blacklist and found one more
    let requests = 0;

    msw.use(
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

    mocked(startManualScrape).mockResolvedValue({ data: { success: true } });
    mocked(startManualScrapeFromMagnet).mockResolvedValue({
      data: { infoHash: "ab".repeat(20) },
    });
    mocked(unblacklistRelease).mockResolvedValue({ data: { success: true } });
    mocked(rescrapeReleases).mockResolvedValue({ data: { newCount: 1 } });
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

Open.test(
  "Selects a release from a magnet link",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.type(
      body.getByRole("textbox", { name: "Magnet link" }),
      magnet,
    );
    await userEvent.click(
      body.getByRole("button", { name: "Select the magnet link" }),
    );

    await expect(mocked(startManualScrapeFromMagnet)).toHaveBeenCalledWith({
      mediaItemId: args.mediaItemId,
      magnet,
    });
    await waitFor(async () =>
      expect(body.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  },
);

/** The releases Riven has for the item, once asked for. */
export const ReleasesShown = meta.story({
  name: "Releases shown",
  async play({ canvas, canvasElement, userEvent }) {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );
    await userEvent.click(
      await body.findByRole("button", { name: "Show releases" }),
    );

    await body.findByText(nameOf(currentRelease));
  },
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
  "Selects a release and closes",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      body.getByRole("button", {
        name: "Select",
        description: nameOf(cachedRelease),
      }),
    );

    await expect(mocked(startManualScrape)).toHaveBeenCalledWith({
      mediaItemId: args.mediaItemId,
      infoHash: cachedRelease.stream.infoHash,
    });
    await waitFor(async () =>
      expect(body.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await expect(await body.findByText("Manual scrape started")).toBeVisible();
  },
);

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
      await body.findByText("Couldn't re-scrape the releases"),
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
    await userEvent.type(
      await body.findByRole("textbox", { name: "Magnet link" }),
      "magnet:?dn=Batman+Begins",
    );
    await userEvent.click(
      body.getByRole("button", { name: "Select the magnet link" }),
    );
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
