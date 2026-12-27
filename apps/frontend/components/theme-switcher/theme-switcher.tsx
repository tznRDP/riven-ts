import { cn } from "cn";
import { Check, Palette } from "lucide-react";

import { Button } from "#components/_ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#components/_ui/dropdown-menu.tsx";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "#components/_ui/tooltip.tsx";
import {
  posterIconStyles,
  usePosterIcons,
} from "#components/providers/poster-icons-provider.tsx";
import { themes, useTheme } from "#components/providers/theme-provider.tsx";

/**
 * Icon button that opens a dropdown for switching the app's colour theme and
 * the look of the state icons on posters.
 */
export function ThemeSwitcher() {
  const { setTheme, theme } = useTheme();
  const { setTheme: setPosterIcons, theme: posterIcons } = usePosterIcons();

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Change Theme">
              <Palette />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        {/* On a phone there's no pointing at the button, only the focus it gets back */}
        <TooltipContent side="right" className="max-md:hidden">
          Switch theme
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        side="right"
        align="end"
        className="
          rounded-2xl border border-white/10 bg-zinc-950/95 shadow-2xl
          shadow-black/50 backdrop-blur-2xl
        "
      >
        <DropdownMenuGroup className="space-y-1 p-2">
          <DropdownMenuLabel>Themes</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {Object.entries(themes).map(([key, name]) => (
            <DropdownMenuItem
              key={key}
              className={cn(
                "flex items-center justify-between",
                theme === key
                  ? `
                    bg-accent/80
                    hover:bg-accent/90
                  `
                  : "hover:bg-accent/80",
              )}
              onClick={() => {
                setTheme(key as keyof typeof themes);
              }}
            >
              <span>{name}</span>
              {theme === key && <Check className="ml-2 size-4" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuGroup className="space-y-1 p-2">
          <DropdownMenuLabel>Poster icons</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {Object.entries(posterIconStyles).map(([key, name]) => (
            <DropdownMenuItem
              key={key}
              className={cn(
                "flex items-center justify-between",
                posterIcons === key
                  ? `
                    bg-accent/80
                    hover:bg-accent/90
                  `
                  : "hover:bg-accent/80",
              )}
              onClick={() => {
                setPosterIcons(key as keyof typeof posterIconStyles);
              }}
            >
              <span>{name}</span>
              {posterIcons === key && <Check className="ml-2 size-4" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
