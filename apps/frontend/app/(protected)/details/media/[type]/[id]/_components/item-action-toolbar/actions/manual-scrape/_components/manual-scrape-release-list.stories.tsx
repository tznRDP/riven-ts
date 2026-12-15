import { expect, fn, mocked } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import {
  blacklistedRelease,
  cachedRelease,
  currentRelease,
  manualScrapeReleases,
  uncachedRelease,
} from "../manual-scrape.fixtures.ts";
import { ManualScrapeReleaseList } from "./manual-scrape-release-list.tsx";

const nameOf = ({ stream }: typeof currentRelease) =>
  String(stream.parsedData["rawTitle"]);

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / ManualScrapeReleaseList",
  component: ManualScrapeReleaseList,
  decorators: [
    // As wide as the manual scrape dialog
    (Story) => (
      <div className="w-180 text-sm">
        <Story />
      </div>
    ),
  ],
  args: {
    releases: manualScrapeReleases,
    onPick: fn(),
    onUnblacklist: fn(),
  },
});

/** The current release, a cached one, a blacklisted one and one that isn't cached. */
export const Default = meta.story();

Default.test(
  "Marks the current, blacklisted and uncached releases",
  async ({ canvas }) => {
    await expect(canvas.getByText(nameOf(currentRelease))).toBeVisible();
    await expect(canvas.getByText("Current")).toBeVisible();
    await expect(canvas.getByText("Blacklisted")).toBeVisible();
    await expect(canvas.getByText("Not cached")).toBeVisible();
    await expect(canvas.getAllByText("Cached")).toHaveLength(3);
    await expect(canvas.getByText("58.3 GiB")).toBeVisible();
    await expect(canvas.getByText("EPSiLON · Rank 5170")).toBeVisible();
  },
);

Default.test(
  "Says why the ranking filters a release out",
  async ({ canvas }) => {
    await expect(
      canvas.getByText(
        `Your ranking filters it out: ${String(blacklistedRelease.filteredReason)}`,
      ),
    ).toBeVisible();
  },
);

Default.test(
  "Picks a release to download",
  async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: "Use this",
        description: nameOf(cachedRelease),
      }),
    );

    await expect(mocked(args.onPick)).toHaveBeenCalledWith(
      cachedRelease.stream.infoHash,
    );
  },
);

Default.test(
  "Picks the current release again",
  async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Use again" }));

    await expect(mocked(args.onPick)).toHaveBeenCalledWith(
      currentRelease.stream.infoHash,
    );
  },
);

Default.test("Can't pick a release that isn't cached", async ({ canvas }) => {
  await expect(
    canvas.getByRole("button", {
      name: "Use this",
      description: nameOf(uncachedRelease),
    }),
  ).toBeDisabled();
});

Default.test(
  "Takes a blacklisted release off the blacklist",
  async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Unblacklist" }));

    await expect(mocked(args.onUnblacklist)).toHaveBeenCalledWith(
      blacklistedRelease.stream.infoHash,
    );
    await expect(mocked(args.onPick)).not.toHaveBeenCalled();
  },
);

/** A release being picked: its button spins, and nothing else can start. */
export const Picking = meta.story({
  args: {
    isBusy: true,
    pickingInfoHash: cachedRelease.stream.infoHash,
  },
});

Picking.test("Can't start anything else", async ({ canvas }) => {
  for (const button of canvas.getAllByRole("button")) {
    await expect(button).toBeDisabled();
  }
});

/** No downloader could be asked which releases it has cached. */
export const CacheUnknown = meta.story({
  args: {
    releases: manualScrapeReleases.map((release) =>
      Object.assign(structuredClone(release), { isCached: null, size: null }),
    ),
  },
});

CacheUnknown.test(
  "Says the cache couldn't be checked, and lets any release be picked",
  async ({ canvas }) => {
    await expect(
      canvas.getByText(
        "Couldn't ask your downloader which of these it has cached.",
      ),
    ).toBeVisible();
    await expect(canvas.queryByText("Not cached")).not.toBeInTheDocument();
    await expect(
      canvas.getByRole("button", {
        name: "Use this",
        description: nameOf(uncachedRelease),
      }),
    ).toBeEnabled();
  },
);

/** Riven hasn't found any releases for the item. */
export const Empty = meta.story({
  args: {
    releases: [],
  },
});

Empty.test("Suggests pasting a magnet link", async ({ canvas }) => {
  await expect(
    canvas.getByText("Riven hasn't found any releases for this yet"),
  ).toBeVisible();
  await expect(
    canvas.getByText("Paste a magnet link to use a release of your own."),
  ).toBeVisible();
});
