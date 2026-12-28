"use client";

import { Palette } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useId, useState } from "react";

import {
  posterIconStyles,
  usePosterIcons,
} from "#components/providers/poster-icons-provider.tsx";
import { themes, useTheme } from "#components/providers/theme-provider.tsx";

/**
 * The app's colour themes and the looks of the state icons on posters, to pick
 * from in a menu. The themes show their own colours, and the name of the one
 * that's pointed at.
 */
export function ThemeSwitcher() {
  const id = useId();
  const { setTheme, theme } = useTheme();
  const { setTheme: setPosterIcons, theme: posterIcons } = usePosterIcons();
  const [pointedAt, setPointedAt] = useState<string>();

  const themeLabelId = `${id}-theme`;
  const posterIconsLabelId = `${id}-poster-icons`;

  return (
    <div
      className="
        flex flex-col gap-3 px-4 py-2
        md:px-2.5
      "
    >
      <div
        className="
          flex items-center gap-3
          md:gap-2.5
        "
      >
        <Palette className="size-4 text-muted-foreground" />
        <span id={themeLabelId} className="flex-1">
          Theme
        </span>
        <span className="text-xs text-muted-foreground">
          {
            Object.entries(themes).find(
              ([key]) => key === (pointedAt ?? theme),
            )?.[1]
          }
        </span>
      </div>
      <RadioGroup.Root
        aria-labelledby={themeLabelId}
        value={theme ?? null}
        onValueChange={(value) => {
          setTheme(value as keyof typeof themes);
        }}
        className="grid grid-cols-[repeat(5,auto)] justify-between gap-y-2.5"
      >
        {Object.entries(themes).map(([key, name]) => (
          <RadioGroup.Item
            key={key}
            value={key}
            aria-label={name}
            onPointerEnter={() => {
              setPointedAt(key);
            }}
            onPointerLeave={() => {
              setPointedAt(undefined);
            }}
            className="
              size-8 rounded-full ring-offset-2 ring-offset-zinc-950
              transition-transform outline-none
              hover:scale-115
              focus-visible:ring-2 focus-visible:ring-ring
              md:size-6
              data-checked:ring-2 data-checked:ring-foreground
            "
          >
            <span
              data-theme-preview={key}
              className="
                block size-full rounded-full bg-linear-135 from-primary from-48%
                to-secondary to-52% ring-1 ring-white/15 ring-inset
              "
            />
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={posterIconsLabelId} className="text-xs text-muted-foreground">
          Poster icons
        </span>
        <RadioGroup.Root
          aria-labelledby={posterIconsLabelId}
          value={posterIcons ?? null}
          onValueChange={(value) => {
            setPosterIcons(value as keyof typeof posterIconStyles);
          }}
          className="
            flex gap-1 rounded-lg bg-white/5 p-1 text-xs
            md:w-full
          "
        >
          {Object.entries(posterIconStyles).map(([key, name]) => (
            <RadioGroup.Item
              key={key}
              value={key}
              className="
                flex-1 rounded-md px-2 py-1 whitespace-nowrap
                text-muted-foreground transition-colors outline-none
                hover:text-foreground
                focus-visible:ring-2 focus-visible:ring-ring
                data-checked:bg-white/12 data-checked:text-foreground
              "
            >
              {name}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </div>
    </div>
  );
}
