"use client";

import { useState } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "#components/_ui/tooltip.tsx";

import { languageTag } from "./more-details.ts";

export interface OriginalTitleProps {
  title: string;
  /** The code of the language it was made in */
  language?: string | null | undefined;
  /** What it's called where it's from, in that language's own letters */
  originalTitle?: string | null | undefined;
  /** The same in Latin letters, when the original isn't and TMDB has it */
  romanisedOriginalTitle?: string | null | undefined;
}

const titleCollator = new Intl.Collator("en", {
  sensitivity: "base",
  ignorePunctuation: true,
});

/**
 * An asterisk for after a foreign title, which shows what it's called where
 * it's from: Gisaengchung (기생충) for Parasite.
 *
 * Nothing for one made in English, or one that goes by its original title,
 * unless that title is in other letters and TMDB has it in Latin ones.
 */
export function OriginalTitle({
  title,
  language,
  originalTitle,
  romanisedOriginalTitle,
}: OriginalTitleProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!language || language === "en" || !originalTitle) {
    return null;
  }

  const original = titleCollator.compare(title, originalTitle) !== 0 && (
    <span lang={languageTag(language)}>{originalTitle}</span>
  );

  if (!original && !romanisedOriginalTitle) {
    return null;
  }

  return (
    <Tooltip open={isOpen} onOpenChange={setIsOpen}>
      <TooltipTrigger
        aria-label="Original title"
        className="
          relative cursor-help align-top text-[0.625em] font-normal text-primary
          after:absolute after:-inset-2
        "
        onClick={(event) => {
          // A click closes a tooltip by default, but a tap is the only way to open it on a touch screen
          event.preventDefault();
          setIsOpen(true);
        }}
      >
        *
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-sm">
        <span>
          {romanisedOriginalTitle}
          {romanisedOriginalTitle && original ? <> ({original})</> : original}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
