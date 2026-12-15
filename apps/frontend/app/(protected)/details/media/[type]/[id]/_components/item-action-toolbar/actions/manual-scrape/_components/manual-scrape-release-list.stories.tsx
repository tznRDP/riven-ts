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

Default.test("Selects a release", async ({ args, canvas, userEvent }) => {
  await userEvent.click(
    canvas.getByRole("button", {
      name: "Select",
      description: nameOf(cachedRelease),
    }),
  );

  await expect(mocked(args.onPick)).toHaveBeenCalledWith(
    cachedRelease.stream.infoHash,
  );
});

Default.test(
  "Re-selects the current release",
  async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Re-select" }));

    await expect(mocked(args.onPick)).toHaveBeenCalledWith(
      currentRelease.stream.infoHash,
    );
  },
);

Default.test("Can't select a release that isn't cached", async ({ canvas }) => {
  await expect(
    canvas.getByRole("button", {
      name: "Select",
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

/** A release being selected: its button spins, and nothing else can start. */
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
  "Marks no release as cached or not, and lets any of them be selected",
  async ({ canvas }) => {
    await expect(canvas.queryByText("Cached")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Not cached")).not.toBeInTheDocument();
    await expect(
      canvas.getByRole("button", {
        name: "Select",
        description: nameOf(uncachedRelease),
      }),
    ).toBeEnabled();
  },
);
