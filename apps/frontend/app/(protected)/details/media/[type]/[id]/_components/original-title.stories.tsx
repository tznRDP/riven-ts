import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { OriginalTitle } from "./original-title.tsx";

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / OriginalTitle",
  component: OriginalTitle,
});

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
  "Starts with the spelling in our letters, and says which language the other is in",
  async ({ canvas }) => {
    await expect(canvas.getByTitle("Original title")).toHaveTextContent(
      "Original title: Rang Zong (ร่างทรง)",
    );
    await expect(canvas.getByText("ร่างทรง")).toHaveAttribute("lang", "th");
  },
);

/** TMDB doesn't have every title in our letters */
export const OnlyInOtherLetters = InOtherLetters.extend({
  args: { romanisedOriginalTitle: null },
});

OnlyInOtherLetters.test(
  "Shows it as it's written there",
  async ({ canvas }) => {
    await expect(canvas.getByTitle("Original title")).toHaveTextContent(
      /^Original title: ร่างทรง$/u,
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
  async ({ canvas }) => {
    await expect(canvas.getByTitle("Original title")).toHaveTextContent(
      /^Original title: Kimi no Na wa\.$/u,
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

SameTitle.test("Doesn't repeat the title", async ({ canvas }) => {
  await expect(canvas.queryByTitle("Original title")).not.toBeInTheDocument();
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

MadeInEnglish.test("Leaves it to foreign titles", async ({ canvas }) => {
  await expect(canvas.queryByTitle("Original title")).not.toBeInTheDocument();
});
