import { ItemGrid } from "#components/item-grid/item-grid.tsx";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Explore",
};

export default function ExploreLayout({ children }: LayoutProps<"/explore">) {
  return <ItemGrid>{children}</ItemGrid>;
}
