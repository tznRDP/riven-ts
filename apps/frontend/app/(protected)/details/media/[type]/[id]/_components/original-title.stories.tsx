import { expect, screen, waitFor } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { OriginalTitle } from "./original-title.tsx";

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / OriginalTitle",
  component: OriginalTitle,
  render: (args) => (
    <div className="flex justify-center p-8 text-5xl font-black">
      <div>
        {args.title}
        <OriginalTitle {...args} />
      </div>
    </div>
  ),
});

const asterisk = { name: "Original title" };

/** Written in other letters, with TMDB's spelling of it in ours */
export const InOtherLetters = meta.story({
  args: {
    title: "The Medium",
    language: "th",
    originalTitle: "ร่างทรง",
    romanisedOriginalTitle: "Rang Zong",
  },
});

InOtherLetters.test(
  "Shows the spelling in our letters first when hovered, and says which language the other is in",
  async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", asterisk));

    const tooltip = await screen.findByRole("tooltip");

    await expect(tooltip).toHaveTextContent("Rang Zong (ร่างทรง)");
    await expect(tooltip.querySelector("[lang]")).toHaveAttribute("lang", "th");
  },
);

InOtherLetters.test(
  "Opens with a tap, and closes with one elsewhere",
  async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.pointer({
      keys: "[TouchA]",
      target: canvas.getByRole("button", asterisk),
    });

    await expect(await screen.findByRole("tooltip")).toBeInTheDocument();

    await userEvent.pointer({ keys: "[TouchA]", target: canvasElement });

    await waitFor(async () => {
      await expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });
  },
);

/** TMDB doesn't have every title in our letters */
export const OnlyInOtherLetters = InOtherLetters.extend({
  args: { romanisedOriginalTitle: null },
});

OnlyInOtherLetters.test(
  "Shows it as it's written there",
  async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", asterisk));

    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      /^ร่างทรง$/u,
    );
  },
);

/** Without an English title, TMDB gives the original one as the title */
export const NoEnglishTitle = meta.story({
  args: {
    title: "君の名は。",
    language: "ja",
    originalTitle: "君の名は。",
    romanisedOriginalTitle: "Kimi no Na wa.",
  },
});

NoEnglishTitle.test(
  "Shows how the title is spelled in our letters",
  async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", asterisk));

    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      /^Kimi no Na wa\.$/u,
    );
  },
);

export const InOurLetters = meta.story({
  args: {
    title: "Let the Right One In",
    language: "sv",
    originalTitle: "Låt den rätte komma in",
    romanisedOriginalTitle: null,
  },
});

/** A foreign movie that goes by the same title everywhere */
export const SameTitle = meta.story({
  args: {
    title: "Amelie",
    language: "fr",
    originalTitle: "Amélie",
    romanisedOriginalTitle: null,
  },
});

SameTitle.test("Has no asterisk", async ({ canvas }) => {
  await expect(canvas.queryByRole("button", asterisk)).not.toBeInTheDocument();
});

/** Made in English, under another title than the one TMDB has for the US */
export const MadeInEnglish = meta.story({
  args: {
    title: "Pirate Radio",
    language: "en",
    originalTitle: "The Boat That Rocked",
    romanisedOriginalTitle: null,
  },
});

MadeInEnglish.test("Has no asterisk", async ({ canvas }) => {
  await expect(canvas.queryByRole("button", asterisk)).not.toBeInTheDocument();
});
