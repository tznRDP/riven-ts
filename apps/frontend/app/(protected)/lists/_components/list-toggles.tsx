"use client";

import { AddressToggle } from "../../_components/address-toggle.tsx";
import { titleTypeOptions } from "../../_utilities/title-types.ts";
import {
  toListAddress,
  trendingTimeOptions,
} from "../_utilities/title-lists.ts";

import type {
  TitleListName,
  TitleListSearchParams,
} from "../_utilities/title-lists.ts";

interface ListTogglesProps {
  list: TitleListName;
  selected: TitleListSearchParams;
}

/**
 * Switches a list between all titles, movies and shows, and what's trending
 * between today and this week too.
 */
export function ListToggles({ list, selected }: ListTogglesProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <AddressToggle
        options={titleTypeOptions}
        value={selected.type}
        getAddress={(type) => toListAddress(list, { ...selected, type })}
      />
      {list === "trending" && (
        <AddressToggle
          options={trendingTimeOptions}
          value={selected.time}
          getAddress={(time) => toListAddress(list, { ...selected, time })}
        />
      )}
    </div>
  );
}
