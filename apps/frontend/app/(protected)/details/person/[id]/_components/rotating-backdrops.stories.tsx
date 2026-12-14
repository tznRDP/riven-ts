import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { haileeSteinfeld } from "../person.fixtures.ts";
import { RotatingBackdrops } from "./rotating-backdrops.tsx";

const meta = preview.meta({
  title: "Pages / PersonDetails / Components / RotatingBackdrops",
  component: RotatingBackdrops,
  args: {
    backdrops: haileeSteinfeld.backdropUrls,
    children: <p className="px-8">The rest of the page goes here.</p>,
  },
});

/** The backdrop the banner opens with: its own background */
const bannerBackdropOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLElement>('[data-slot="hero-banner"]')?.style
    .backgroundImage;

export const Default = meta.story();

Default.test(
  "Opens on the first backdrop, with the page under the banner",
  async ({ args, canvas, canvasElement }) => {
    const [first] = args.backdrops;

    expect.assert(first);

    await expect(bannerBackdropOf(canvasElement)).toBe(`url("${first}")`);
    await expect(
      canvas.getByText("The rest of the page goes here."),
    ).toBeVisible();
  },
);

// Someone with no backdrops at all
export const NoBackdrops = meta.story({
  args: { backdrops: [] },
});

NoBackdrops.test(
  "Shows the page without a banner",
  async ({ canvas, canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-slot="hero-banner"]'),
    ).toBeNull();
    await expect(
      canvas.getByText("The rest of the page goes here."),
    ).toBeVisible();
  },
);
