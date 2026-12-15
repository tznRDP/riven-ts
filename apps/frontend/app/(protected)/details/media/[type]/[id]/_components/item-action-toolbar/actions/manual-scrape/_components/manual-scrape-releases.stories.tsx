import { expect, fn, mocked } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import {
  blacklistedRelease,
  cachedRelease,
  currentRelease,
  manualScrapeReleases,
  uncachedRelease,
} from "../manual-scrape.fixtures.ts";
import { ManualScrapeReleases } from "./manual-scrape-releases.tsx";

const nameOf = ({ stream }: typeof currentRelease) =>
  String(stream.parsedData["rawTitle"]);

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / ManualScrapeReleases",
  component: ManualScrapeReleases,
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
    onRescrape: fn(),
  },
});

/** The releases that can be selected and that the ranking accepts, with the rest behind Show all. */
export const Default = meta.story();

Default.test(
  "Shows only the releases the ranking accepts that are cached",
  async ({ canvas }) => {
    await expect(canvas.getByText(nameOf(currentRelease))).toBeVisible();
    await expect(canvas.getByText(nameOf(cachedRelease))).toBeVisible();
    await expect(
      canvas.queryByText(nameOf(blacklistedRelease)),
    ).not.toBeInTheDocument();
    await expect(
      canvas.queryByText(nameOf(uncachedRelease)),
    ).not.toBeInTheDocument();
    await expect(canvas.getByText("Showing 2 of 4 releases")).toBeVisible();
  },
);

Default.test(
  "Shows every release with Show all",
  async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("switch", { name: "Show all" }));

    await expect(canvas.getByText(nameOf(blacklistedRelease))).toBeVisible();
    await expect(canvas.getByText(nameOf(uncachedRelease))).toBeVisible();
    await expect(canvas.getByText("4 releases")).toBeVisible();
  },
);

Default.test(
  "Narrows the releases down to the ones with every word searched for",
  async ({ canvas, userEvent }) => {
    await userEvent.type(
      canvas.getByRole("textbox", { name: "Search releases" }),
      "1080p sparks",
    );

    await expect(canvas.getByText(nameOf(cachedRelease))).toBeVisible();
    await expect(
      canvas.queryByText(nameOf(currentRelease)),
    ).not.toBeInTheDocument();
    await expect(canvas.getByText("Showing 1 of 4 releases")).toBeVisible();
  },
);

Default.test(
  "Points out the hidden releases a search matches, and shows them",
  async ({ canvas, userEvent }) => {
    await userEvent.type(
      canvas.getByRole("textbox", { name: "Search releases" }),
      "cam",
    );

    await expect(
      canvas.getByText("1 more release matches among the hidden ones.", {
        exact: false,
      }),
    ).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Show them" }));

    await expect(canvas.getByText(nameOf(blacklistedRelease))).toBeVisible();
    await expect(
      canvas.getByRole("switch", { name: "Show all" }),
    ).toBeChecked();
  },
);

Default.test(
  "Says when nothing matches a search, and clears it",
  async ({ canvas, userEvent }) => {
    const search = canvas.getByRole("textbox", { name: "Search releases" });

    await userEvent.type(search, "encore");

    await expect(canvas.getByText('No releases match "encore"')).toBeVisible();

    await userEvent.click(
      canvas.getByRole("button", { name: "Clear the search" }),
    );

    await expect(search).toHaveValue("");
    await expect(canvas.getByText(nameOf(currentRelease))).toBeVisible();
  },
);

Default.test("Re-scrapes", async ({ args, canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole("button", { name: "Re-scrape" }));

  await expect(mocked(args.onRescrape)).toHaveBeenCalledOnce();
});

/** A re-scrape under way: its button spins until the scrapers are done. */
export const Rescraping = meta.story({
  args: {
    isRescraping: true,
  },
});

Rescraping.test("Can't re-scrape again yet", async ({ canvas }) => {
  await expect(
    canvas.getByRole("button", { name: "Re-scrape" }),
  ).toBeDisabled();
});

/** None of the releases are cached and pass the ranking. */
export const NoneSelectable = meta.story({
  name: "None selectable",
  args: {
    releases: [blacklistedRelease, uncachedRelease],
  },
});

NoneSelectable.test(
  "Says so, and offers to show them all",
  async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText("No cached releases pass your ranking"),
    ).toBeVisible();
    await expect(
      canvas.getByText("Show all to see the 2 releases Riven has found."),
    ).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Show all" }));

    await expect(canvas.getByText(nameOf(uncachedRelease))).toBeVisible();
  },
);

/** Riven hasn't found any releases for the item. */
export const NoReleases = meta.story({
  name: "No releases",
  args: {
    releases: [],
  },
});

NoReleases.test("Suggests a scrape or a magnet link", async ({ canvas }) => {
  await expect(
    canvas.getByText("Riven hasn't found any releases for this yet"),
  ).toBeVisible();
  await expect(
    canvas.getByText("Scrape to ask the scrapers, or paste a magnet link."),
  ).toBeVisible();
});

NoReleases.test(
  "Calls the button Scrape, as there's nothing to scrape again",
  async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.queryByRole("button", { name: "Re-scrape" }),
    ).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Scrape" }));

    await expect(mocked(args.onRescrape)).toHaveBeenCalledOnce();
  },
);

/** No downloader could be asked which releases it has cached. */
export const CacheUnknown = meta.story({
  args: {
    releases: manualScrapeReleases.map((release) =>
      Object.assign(structuredClone(release), { isCached: null, size: null }),
    ),
  },
});

CacheUnknown.test(
  "Says the cache couldn't be checked, and still shows what the ranking accepts",
  async ({ canvas }) => {
    await expect(
      canvas.getByText(
        "Couldn't ask your downloader which of these it has cached.",
      ),
    ).toBeVisible();
    await expect(canvas.getByText(nameOf(uncachedRelease))).toBeVisible();
    await expect(
      canvas.queryByText(nameOf(blacklistedRelease)),
    ).not.toBeInTheDocument();
  },
);
