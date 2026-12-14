import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { longBiography, shortBiography } from "../person.fixtures.ts";
import { PersonBiography } from "./person-biography.tsx";

const meta = preview.meta({
  title: "Pages / PersonDetails / Components / PersonBiography",
  component: PersonBiography,
  args: { biography: shortBiography },
});

/**
 * Takes focus off the button that was pressed, as whether a focused button
 * shows its ring depends on how the browser was last used, which differs from
 * run to run.
 */
const blurButton = (button: HTMLElement) => {
  button.blur();
};

/** Waits for the text to be measured, which happens a frame after it renders */
const afterMeasuring = async () =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });

export const Short = meta.story();

Short.test("Shows a short biography whole", async ({ canvas }) => {
  await expect(canvas.getByText(/an American actress/u)).toBeVisible();

  await afterMeasuring();

  await expect(
    canvas.queryByRole("button", { name: "Read more" }),
  ).not.toBeInTheDocument();
});

export const Long = meta.story({
  args: { biography: longBiography },
});

Long.test(
  "Shows the start of a long biography until Read more is pressed",
  async ({ canvas, userEvent }) => {
    const readMore = await canvas.findByRole("button", { name: "Read more" });
    const biography = canvas.getByText(/an American actress/u);
    const cutHeight = biography.getBoundingClientRect().height;

    await expect(readMore).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(readMore);

    const showLess = canvas.getByRole("button", { name: "Show less" });

    await expect(showLess).toHaveAttribute("aria-expanded", "true");
    await expect(biography.getBoundingClientRect().height).toBeGreaterThan(
      cutHeight,
    );

    blurButton(showLess);
  },
);

Long.test(
  "Cuts it short again when Show less is pressed",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Read more" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Show less" }));

    const readMore = canvas.getByRole("button", { name: "Read more" });

    await expect(readMore).toHaveAttribute("aria-expanded", "false");

    blurButton(readMore);
  },
);
