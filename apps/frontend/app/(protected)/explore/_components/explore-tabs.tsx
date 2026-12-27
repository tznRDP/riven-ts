"use client";

import { useSearchParams } from "next/navigation";

import { AddressToggle } from "../../_components/address-toggle.tsx";
import { ExploreAddress, toTabAddress } from "../_utilities/explore-view.ts";

import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";
import type { ExploreTab } from "../_utilities/explore-view.ts";

const tabs = [
  { label: "All", value: "all" },
  { label: "Movies", value: "movie" },
  { label: "TV Shows", value: "show" },
  { label: "People", value: "person" },
  { label: "Studios", value: "studio" },
] as const satisfies readonly ToggleOption<ExploreTab>[];

/** Switches what Explore is about, whether there's a search or not. */
export function ExploreTabs() {
  const address = ExploreAddress.parse(Object.fromEntries(useSearchParams()));

  return (
    <AddressToggle
      options={tabs}
      value={address.type}
      isCompact
      getAddress={(tab) => toTabAddress(address, tab)}
    />
  );
}
