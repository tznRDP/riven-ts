"use client";

import { useState } from "react";

import { ViewAllLink } from "#app/(protected)/_components/view-all-link.tsx";
import { AnimatedToggle } from "#components/animated-toggle/animated-toggle.tsx";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";

import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";
import type { Route } from "next";
import type { ReactNode } from "react";

interface ToggledSectionProps<T extends string> {
  title: string;
  /** What the toggle switches between. The first one shows at first. */
  options: readonly [ToggleOption<T>, ...ToggleOption<T>[]];
  slots: Record<T, ReactNode>;
  /** Where View All goes, for each option. Left out, there's no View All. */
  viewAllHrefs?: Record<T, Route>;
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
  const viewAllHref = viewAllHrefs?.[selected];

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
          className="
            flex flex-wrap items-center justify-between gap-3
            sm:flex-nowrap
          "
          aria-label={`${title} actions`}
        >
          <AnimatedToggle options={options} onChange={setSelected} isCompact />
          {viewAllHref && <ViewAllLink href={viewAllHref} />}
        </section>
      </div>
      {slots[selected]}
    </>
  );
}
