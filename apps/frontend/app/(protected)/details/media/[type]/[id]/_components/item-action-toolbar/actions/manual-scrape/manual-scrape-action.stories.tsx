import { HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";
import { expect, mocked, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { api } from "#mocks/graphql.ts";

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
    // The list is loaded again after a release is taken off the blacklist
    let requests = 0;

    msw.use(
      api.query(GET_MANUAL_SCRAPE_RELEASES, () => {
        requests += 1;

        return HttpResponse.json({
          data: {
            manualScrapeReleases:
              requests === 1
                ? manualScrapeReleases
                : manualScrapeReleases.map((release) =>
                    Object.assign(structuredClone(release), {
                      isBlacklisted: false,
                    }),
                  ),
          },
        });
      }),
    );

    mocked(startManualScrape).mockResolvedValue({ data: { success: true } });
    mocked(startManualScrapeFromMagnet).mockResolvedValue({
      data: { infoHash: "ab".repeat(20) },
    });
    mocked(unblacklistRelease).mockResolvedValue({ data: { success: true } });
  },
});

/** The button in the item's toolbar. */
export const Closed = meta.story();

Closed.test("Opens on the toolbar's button", async ({ canvas }) => {
  await expect(
    canvas.getByRole("button", { name: "Manual Scrape" }),
  ).toBeVisible();
});

/** The dialog, with the releases Riven has for the item. */
export const Open = meta.story({
  async play({ canvas, canvasElement, userEvent }) {
    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
    );

    await within(canvasElement.ownerDocument.body).findByText(
      nameOf(currentRelease),
    );
  },
});

Open.test(
  "Downloads the picked release and closes",
  async ({ args, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      body.getByRole("button", {
        name: "Use this",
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

Open.test(
  "Downloads a release from a magnet link",
  async ({ args, canvasElement, userEvent }) => {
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
  },
);

Open.test(
  "Takes a release off the blacklist and loads the list again",
  async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);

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
    await body.findByText(nameOf(currentRelease));
    await userEvent.type(
      body.getByRole("textbox", { name: "Magnet link" }),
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
  async play({ canvas, userEvent }) {
    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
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
  async play({ canvas, userEvent }) {
    await userEvent.click(
      canvas.getByRole("button", { name: "Manual Scrape" }),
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
