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
 * What a foreign movie or show is called where it's from, for under its title:
 * Gisaengchung (기생충) for Parasite.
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
    <p className="text-base text-muted-foreground" title="Original title">
      <span className="sr-only">Original title: </span>
      {romanisedOriginalTitle}
      {romanisedOriginalTitle && original ? <> ({original})</> : original}
    </p>
  );
}
