import { expect, fn, mocked } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { seasonFiles } from "../manual-scrape.fixtures.ts";
import { ManualScrapeFiles } from "./manual-scrape-files.tsx";

const [episode21, doubleEpisode, episode24, gagReel] = seasonFiles.files;

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / ManualScrapeFiles",
  component: ManualScrapeFiles,
  args: {
    releaseName: "Friends.S08.1080p.BluRay.x264-ROVERS",
    title: "Friends: Season 8",
    isCached: true,
    files: seasonFiles.files,
    episodes: seasonFiles.episodes,
    isStarting: false,
    onAccept: fn(),
    onSelectAnyway: fn(),
    onCancel: fn(),
  },
  decorators: [
    (Story) => (
      <div className="max-w-3xl">
        <Story />
      </div>
    ),
  ],
});

/** A season pack as Riven maps it, with a double episode and extras it couldn't place. */
export const Default = meta.story();

Default.test(
  "Shows each file with the season and episodes Riven mapped it to",
  async ({ canvas }) => {
    expect.assert(doubleEpisode && gagReel);

    await expect(
      canvas.getByRole("textbox", { name: `Season for ${doubleEpisode.name}` }),
    ).toHaveValue("8");
    await expect(
      canvas.getByRole("textbox", {
        name: `Episode for ${doubleEpisode.name}`,
      }),
    ).toHaveValue("22-23");
    await expect(
      canvas.getByRole("textbox", { name: `Episode for ${gagReel.name}` }),
    ).toHaveValue("");
    await expect(
      canvas.getByText("Not mapped, so it's left out"),
    ).toBeVisible();
    await expect(canvas.getByText("Every episode has a file.")).toBeVisible();
  },
);

Default.test(
  "Accepts the files mapped, leaving the others out",
  async ({ args, canvas, userEvent }) => {
    expect.assert(episode21 && doubleEpisode && episode24);

    await userEvent.click(canvas.getByRole("button", { name: "Accept" }));

    await expect(mocked(args.onAccept)).toHaveBeenCalledOnce();
    await expect(mocked(args.onAccept)).toHaveBeenCalledWith([
      { path: episode21.path, seasonNumber: 8, episodeNumbers: [21] },
      { path: doubleEpisode.path, seasonNumber: 8, episodeNumbers: [22, 23] },
      { path: episode24.path, seasonNumber: 8, episodeNumbers: [24] },
    ]);
  },
);

Default.test(
  "Says what's wrong with an episode typed, and won't accept until it's fixed",
  async ({ canvas, userEvent }) => {
    expect.assert(gagReel);

    const episodeField = canvas.getByRole("textbox", {
      name: `Episode for ${gagReel.name}`,
    });

    await userEvent.type(
      canvas.getByRole("textbox", { name: `Season for ${gagReel.name}` }),
      "8",
    );
    await userEvent.type(episodeField, "23");

    await expect(
      canvas.getByText("S08E23 already has a file above"),
    ).toBeVisible();
    await expect(episodeField).toHaveAttribute("aria-invalid", "true");
    await expect(canvas.getByRole("button", { name: "Accept" })).toBeDisabled();

    await userEvent.clear(episodeField);
    await userEvent.type(episodeField, "25");

    await expect(
      canvas.getByText('S08E25 isn\'t part of "Friends: Season 8"'),
    ).toBeVisible();
  },
);

Default.test(
  "Removes a file with its X, and lists the episodes left without one",
  async ({ args, canvas, userEvent }) => {
    expect.assert(doubleEpisode && episode21 && episode24);

    await userEvent.click(
      canvas.getByRole("button", { name: `Remove ${doubleEpisode.name}` }),
    );

    await expect(
      canvas.queryByText(doubleEpisode.name),
    ).not.toBeInTheDocument();
    await expect(
      canvas.getByText("No file for S08E22, S08E23. They keep what they have."),
    ).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Accept" }));

    await expect(mocked(args.onAccept)).toHaveBeenCalledOnce();
    await expect(mocked(args.onAccept)).toHaveBeenCalledWith([
      { path: episode21.path, seasonNumber: 8, episodeNumbers: [21] },
      { path: episode24.path, seasonNumber: 8, episodeNumbers: [24] },
    ]);
  },
);

Default.test("Goes back on Cancel", async ({ args, canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));

  await expect(mocked(args.onCancel)).toHaveBeenCalledOnce();
  await expect(mocked(args.onAccept)).not.toHaveBeenCalled();
});

/** The release is starting, so it can't be accepted again. */
export const Starting = meta.story({
  args: { isStarting: true },
});

Starting.test("Can't be accepted twice", async ({ canvas }) => {
  await expect(canvas.getByRole("button", { name: "Accept" })).toBeDisabled();
});

/** The release isn't cached, so it can't be selected, as in the release list. */
export const Uncached = meta.story({
  args: { isCached: false, files: [], episodes: seasonFiles.episodes },
});

Uncached.test(
  "Says it isn't cached, and only goes back",
  async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText(
        "The release isn't cached on your downloader, so it can't be selected yet.",
      ),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Select anyway" }),
    ).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));

    await expect(mocked(args.onCancel)).toHaveBeenCalledOnce();
  },
);

/** The release has no video files, so there's nothing Riven could map. */
export const NoVideoFiles = meta.story({
  args: { files: [] },
});

NoVideoFiles.test(
  "Says it has no video files, and can't be selected",
  async ({ canvas }) => {
    await expect(
      canvas.getByText(
        "The release has no video files Riven can use, so it can't be selected.",
      ),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Select anyway" }),
    ).not.toBeInTheDocument();
  },
);

/** No downloader could be asked for the release's files. */
export const CacheUnknown = meta.story({
  args: { isCached: null, files: [] },
});

CacheUnknown.test(
  "Says the downloader couldn't be asked, and can select it anyway",
  async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText(/couldn't ask your downloader for the release's files/u),
    ).toBeVisible();

    await userEvent.click(
      canvas.getByRole("button", { name: "Select anyway" }),
    );

    await expect(mocked(args.onSelectAnyway)).toHaveBeenCalledOnce();
  },
);
