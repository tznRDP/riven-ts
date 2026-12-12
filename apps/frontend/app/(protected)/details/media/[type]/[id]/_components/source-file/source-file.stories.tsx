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
    tags: [
      "2160p",
      "BluRay REMUX",
      "HEVC",
      "10-bit",
      "HDR",
      "TrueHD Atmos 7.1",
    ],
    group: "EPSiLON",
  },
});

Movie.test(
  "Shows the file's name, its size and where it came from",
  async ({ args, canvas }) => {
    await expect(canvas.getByText(args.filename)).toBeVisible();
    await expect(canvas.getByText("58.3 GiB")).toBeVisible();
    await expect(canvas.getByText("EPSiLON · via TorBox")).toBeVisible();
  },
);

// Below the cast, where More Details labels its parts in small capitals
export const InTheSection = Movie.extend({
  args: {
    variant: "section",
  },
});

// A release riven couldn't tell much about, from a service it doesn't name
export const FewDetails = meta.story({
  args: {
    filename: "some.release.mkv",
    size: 1.4,
    units: "GiB",
    provider: null,
    tags: [],
  },
});

InTheSection.test(
  "Puts the size beside where the file came from",
  async ({ canvas }) => {
    await expect(
      canvas.getByText("58.3 GiB · EPSiLON · via TorBox"),
    ).toBeVisible();
  },
);
