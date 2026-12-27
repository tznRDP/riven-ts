"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { AnimatedToggle } from "#components/animated-toggle/animated-toggle.tsx";

import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";
import type { Route } from "next";

interface AddressToggleProps<T extends string> {
  options: readonly [ToggleOption<T>, ...ToggleOption<T>[]];
  /** What the page's address says is selected. */
  value: T;
  /** The page's address with another option selected. */
  getAddress: (value: T) => Route;
  /** Puts the options closer together on a phone, for when there are too many to fit otherwise. */
  isCompact?: boolean;
}

/**
 * A toggle that keeps its choice in the page's address, so it's still there
 * after a refresh, or on the way back to the page.
 *
 * The toggle moves right away. Until the page follows, it has `data-pending`,
 * for what it switches to show that it's on its way.
 */
export function AddressToggle<T extends string>({
  options,
  value,
  getAddress,
  isCompact = false,
}: AddressToggleProps<T>) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [shownValue, setShownValue] = useOptimistic(value);

  return (
    <div data-pending={isPending ? "" : undefined}>
      <AnimatedToggle
        options={options}
        value={shownValue}
        isCompact={isCompact}
        onChange={(selectedValue) => {
          startTransition(() => {
            setShownValue(selectedValue);
            // Not a page of its own, so the way back skips it
            router.replace(getAddress(selectedValue), { scroll: false });
          });
        }}
      />
    </div>
  );
}
