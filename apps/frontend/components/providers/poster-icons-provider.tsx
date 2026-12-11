"use client";

import { createThemes } from "@wrksz/themes/next/create-themes";

/** The looks to choose from for the state icons on posters. */
export const posterIconStyles = {
  coloured: "Coloured",
  glass: "Dark glass",
} as const satisfies Record<string, string>;

type PosterIconStyle = keyof typeof posterIconStyles;

export const defaultPosterIconStyle = "coloured" satisfies PosterIconStyle;

// Saved in the browser like the colour theme, and set on <body> so the two
// providers don't share an element. CSS picks the look with the
// `poster-glass:` variant.
const posterIconsConfig = createThemes({
  attribute: "data-poster-icons",
  defaultTheme: defaultPosterIconStyle,
  enableColorScheme: false,
  enableSystem: false,
  storageKey: "poster-icons",
  target: "body",
  themes: Object.keys(posterIconStyles) as [
    PosterIconStyle,
    ...PosterIconStyle[],
  ],
});

export const {
  NextThemeProvider: PosterIconsProvider,
  useTheme: usePosterIcons,
} = posterIconsConfig;
