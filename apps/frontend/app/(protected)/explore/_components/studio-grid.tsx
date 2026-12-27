import type { PropsWithChildren } from "react";

/** The grid of studios to choose from. A set of 24 fills it at every width. */
export function StudioGrid({ children }: PropsWithChildren) {
  return (
    <div
      className="
        grid grid-cols-2 gap-6
        md:grid-cols-3
        xl:grid-cols-4
        2xl:grid-cols-6
      "
    >
      {children}
    </div>
  );
}
