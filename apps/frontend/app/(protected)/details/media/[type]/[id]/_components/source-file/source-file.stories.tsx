import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { SourceFile } from "./source-file.tsx";

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / SourceFile",
  component: SourceFile,
  decorators: [
    // As wide as the column beside the overview on a wide screen
    (Story) => (
      <div className="w-160 text-sm">
        <Story />
      </div>
    ),
  ],
});

export const Movie = meta.story({
  args: {
    filename: "It.2017.2160p.UHD.BluRay.REMUX.HDR.HEVC.Atmos-EPSiLON.mkv",
    size: 58.3,
    units: "GiB",
    provider: "torbox",
  },
});

Movie.test(
  "Shows the file's name, its size and where it came from",
  async ({ args, canvas }) => {
    await expect(canvas.getByText(args.filename)).toBeVisible();
    await expect(canvas.getByText("58.3 GiB")).toBeVisible();
    await expect(canvas.getByText("via TorBox ·")).toBeVisible();
  },
);

// Below the cast, where More Details labels its parts in small capitals
export const InTheSection = Movie.extend({
  args: {
    variant: "section",
  },
});

// A file from a service riven doesn't name
export const UnknownOrigin = meta.story({
  args: {
    filename: "some.release.mkv",
    size: 1.4,
    units: "GiB",
    provider: null,
  },
});

UnknownOrigin.test("Shows just the size", async ({ canvas }) => {
  await expect(canvas.getByText("1.4 GiB")).toBeVisible();
  await expect(
    canvas.queryByText("·", { exact: false }),
  ).not.toBeInTheDocument();
});

InTheSection.test(
  "Puts the size beside where the file came from",
  async ({ canvas }) => {
    await expect(canvas.getByText("58.3 GiB · via TorBox")).toBeVisible();
  },
);

// A season riven grabbed in one release: the pack, its files' total size and how many there are
export const Pack = meta.story({
  args: {
    label: "Source",
    filename: "Arcane.S01.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
    fileCount: 9,
    size: 18.9,
    units: "GiB",
    provider: "torbox",
  },
});

Pack.test(
  "Shows the pack's name, its size and how many files it gave",
  async ({ args, canvas }) => {
    await expect(canvas.getByText("Source")).toBeVisible();
    await expect(canvas.getByText(args.filename)).toBeVisible();
    await expect(canvas.getByText("18.9 GiB")).toBeVisible();
    await expect(canvas.getByText("9 files · via TorBox ·")).toBeVisible();
  },
);

// A pack of which one episode is still from it, as the rest were grabbed again since
export const PackWithOneFile = Pack.extend({
  args: {
    fileCount: 1,
    size: 2.1,
  },
});

PackWithOneFile.test("Counts a single file as one", async ({ canvas }) => {
  await expect(canvas.getByText("1 file · via TorBox ·")).toBeVisible();
});
