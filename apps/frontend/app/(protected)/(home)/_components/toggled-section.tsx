"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "#components/_ui/button.tsx";
import { AnimatedToggle } from "#components/animated-toggle/animated-toggle.tsx";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";

import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";
import type { LinkProps } from "next/link";
import type { ReactNode } from "react";

type ListHref = LinkProps<`/lists/${string}/${string}`>["href"];

interface ToggledSectionProps<T extends string> {
  title: string;
  /** What the toggle switches between. The first one shows at first. */
  options: readonly [ToggleOption<T>, ...ToggleOption<T>[]];
  slots: Record<T, ReactNode>;
  /** Where View All goes, for each option. Left out, there's no View All. */
  viewAllHrefs?: Record<T, ListHref>;
}

/**
 * A titled section with a toggle beside the title. The client owns which option
 * is selected and swaps between server-rendered slots, so toggling never
 * triggers a refetch.
 */
export function ToggledSection<T extends string>({
  title,
  options,
  slots,
  viewAllHrefs,
}: ToggledSectionProps<T>) {
  const [selected, setSelected] = useState<T>(options[0].value);
  const viewAllHref: ListHref | undefined = viewAllHrefs?.[selected];

  return (
    <>
      {/* A phone has no room for the title and its actions on one line */}
      <div
        className="
          mb-1 flex flex-col
          sm:flex-row sm:items-center sm:justify-between
        "
      >
        <SectionHeading title={title} />
        <section
          className="flex items-center justify-between gap-3"
          aria-label={`${title} actions`}
        >
          <AnimatedToggle options={options} onChange={setSelected} />
          {viewAllHref && (
            <Button
              asChild
              className="
                h-9 w-24 rounded-xl border border-white/10 bg-black/20 text-xs
                font-bold text-muted-foreground shadow-inner backdrop-blur-md
                transition-all
                hover:bg-black/40 hover:text-foreground
              "
              variant="ghost"
              type="button"
            >
              <Link href={viewAllHref}>View All</Link>
            </Button>
          )}
        </section>
      </div>
      {slots[selected]}
    </>
  );
}
