import { expect, waitFor, within } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { defaultPosterIconStyle } from "#components/providers/poster-icons-provider.tsx";
import { defaultTheme, themes } from "#components/providers/theme-provider.tsx";
import { ThemeSwitcher } from "#components/theme-switcher/theme-switcher.tsx";

import type { StoryContext } from "@storybook/nextjs-vite";

const meta = preview.meta({
  title: "Components/Theme Switcher",
  component: ThemeSwitcher,
  // Like in the menu it's a part of
  decorators: [
    (Story) => (
      <div className="w-54 rounded-2xl bg-zinc-950 p-2 text-sm">
        <Story />
      </div>
    ),
  ],
  beforeEach() {
    return () => {
      localStorage.setItem("theme", defaultTheme);
      localStorage.setItem("poster-icons", defaultPosterIconStyle);
    };
  },
});

const getThemes = (canvas: StoryContext["canvas"]) =>
  within(canvas.getByRole("radiogroup", { name: "Theme" }));

export const Default = meta.story({});

Default.test(
  "Switches the theme when its colours are picked",
  async ({ canvas, userEvent }) => {
    const testCases = [
      ["Amber Minimal", "amberminimal"],
      ["Amethyst Haze", "amethysthaze"],
    ] as const;

    for (const [themeName, themeValue] of testCases) {
      const theme = getThemes(canvas).getByRole("radio", { name: themeName });

      await userEvent.click(theme);

      await waitFor(async () => {
        await expect(document.documentElement).toHaveAttribute(
          "data-theme",
          themeValue,
        );
      });
      await expect(theme).toBeChecked();
    }
  },
);

Default.test(
  "Shows the name of the theme that's pointed at",
  async ({ canvas, userEvent }) => {
    const theme = getThemes(canvas).getByRole("radio", { name: "Catppuccin" });

    await expect(canvas.getByText(themes[defaultTheme])).toBeVisible();

    await userEvent.hover(theme);

    await expect(canvas.getByText("Catppuccin")).toBeVisible();

    await userEvent.unhover(theme);

    await expect(canvas.getByText(themes[defaultTheme])).toBeVisible();
  },
);

// Each theme's styles have to be there for its preview too, or it shows the colours of the current one
Default.test("Shows every theme in its own colours", async ({ canvas }) => {
  const previews = getThemes(canvas)
    .getAllByRole("radio")
    .map(
      ({ firstElementChild: colours }) =>
        colours && getComputedStyle(colours).backgroundImage,
    );

  await expect(new Set(previews).size).toBe(Object.keys(themes).length);
});

Default.test(
  "Switches the poster icons when a look is picked",
  async ({ canvas, userEvent }) => {
    const testCases = [
      ["Dark glass", "glass"],
      ["Coloured", "coloured"],
    ] as const;

    for (const [lookName, lookValue] of testCases) {
      await userEvent.click(canvas.getByRole("radio", { name: lookName }));

      await waitFor(async () => {
        await expect(document.body).toHaveAttribute(
          "data-poster-icons",
          lookValue,
        );
      });
    }
  },
);
