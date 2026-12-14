import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { Button } from "#components/_ui/button.tsx";
import { HeroBanner } from "#components/media/hero-banner/hero-banner.tsx";

const meta = preview.meta({
  title: "Media / HeroBanner",
  component: HeroBanner,
  args: {
    backdropUrl:
      "https://image.tmdb.org/t/p/w1920/9E2y5Q7WlCVNEhP5GiVTjhEhx1o.jpg",
    logo: {
      aspectRatio: 2 / 3,
      height: 600,
      width: 400,
      url: "https://image.tmdb.org/t/p/w500/nxUlI9IPiieWnzHviapG0akZkz8.png",
    },
    trailer: null,
  },
});

export const Default = meta.story();

export const WithTrailer = meta.story({
  args: {
    trailer: {
      id: "",
      url: "",
      name: "Official Trailer",
      site: "YouTube",
      key: "dQw4w9WgXcQ",
    },
  },
});

WithTrailer.test(
  'Plays the trailer when the "Trailer" button is clicked and closes it when the "Close trailer" button is clicked',
  async ({ canvas, userEvent }) => {
    const trailerButton = canvas.getByRole("button", { name: /trailer/iu });

    await userEvent.click(trailerButton);

    const trailerIframe = await canvas.findByTitle("Trailer");

    await expect(trailerIframe).toBeVisible();
    await expect(trailerButton).not.toBeVisible();

    await expect(trailerIframe).toHaveAttribute(
      "src",
      expect.stringContaining("youtube-nocookie.com/embed/dQw4w9WgXcQ"),
    );

    const closeTrailerButton = canvas.getByRole("button", {
      name: /close trailer/iu,
    });

    await userEvent.click(closeTrailerButton);

    await expect(trailerIframe).not.toBeVisible();

    const trailerButtonAfterClose = canvas.getByRole("button", {
      name: /trailer/iu,
    });

    await expect(trailerButtonAfterClose).toBeVisible();
  },
);

export const NoLogo = meta.story({
  args: {
    logo: null,
  },
});

export const Empty = meta.story({
  args: {
    backdropUrl: null,
    logo: null,
    trailer: null,
  },
});

const backdrops = [
  "https://image.tmdb.org/t/p/w1920/9E2y5Q7WlCVNEhP5GiVTjhEhx1o.jpg",
  "https://image.tmdb.org/t/p/original/sYXLeu5usz6yEz0k00FYvtEdodD.jpg",
] as const;

/** A banner whose backdrop changes, as the person page's does every few seconds */
export const ChangingBackdrop = meta.story({
  args: { logo: null },
  render: (args) => {
    const [index, setIndex] = useState(0);

    return (
      <div className="flex flex-col items-start gap-2">
        <div className="w-full">
          <HeroBanner {...args} backdropUrl={backdrops[index]} />
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setIndex((current) => (current + 1) % backdrops.length);
          }}
          type="button"
        >
          Next backdrop
        </Button>
      </div>
    );
  },
});

ChangingBackdrop.test(
  "Fades each next backdrop in over the one before it",
  async ({ canvas, canvasElement, userEvent }) => {
    // Both backdrops have loaded, as the person page waits for the next one to
    await Promise.all(
      backdrops.map(async (url) => {
        const image = new globalThis.Image();

        image.src = url;

        await image.decode();
      }),
    );

    const nextBackdrop = canvas.getByRole("button", { name: "Next backdrop" });
    const layers = () => [
      ...canvasElement.querySelectorAll<HTMLElement>(
        '[data-slot="hero-banner-backdrop"]',
      ),
    ];

    await userEvent.click(nextBackdrop);

    await expect(
      layers().map(({ style }) => style.backgroundImage),
    ).toStrictEqual([`url("${backdrops[1]}")`]);

    // Back round to the first, which fades in over the second
    await userEvent.click(nextBackdrop);

    // Whether the pressed button shows its focus ring differs from run to run
    nextBackdrop.blur();

    await expect(
      layers().map(({ style }) => style.backgroundImage),
    ).toStrictEqual([`url("${backdrops[1]}")`, `url("${backdrops[0]}")`]);

    const top = layers().at(-1);

    expect.assert(top);

    // The fade takes a second
    await waitFor(() => expect(getComputedStyle(top).opacity).toBe("1"), {
      timeout: 2000,
    });
  },
);
