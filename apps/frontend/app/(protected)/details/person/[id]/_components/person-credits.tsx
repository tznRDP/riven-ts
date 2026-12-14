"use client";

import { InfiniteItemGrid } from "#app/(protected)/_components/infinite-item-grid/infinite-item-grid.tsx";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "#components/_ui/tabs.tsx";
import { ItemGrid } from "#components/item-grid/item-grid.tsx";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";

import { castCaption, crewCaption } from "./person-credit-items.ts";

import type { TmdbCreditRole } from "#app/_types/__generated__/graphql.ts";
import type { CreditItem, FetchCreditsPage } from "./person-credit-items.ts";

interface RoleCredits {
  /** How many movies and shows they have credits for in the role */
  count: number;
  firstPage: Map<string, CreditItem>;
}

interface PersonCreditsProps {
  credits: Record<TmdbCreditRole, RoleCredits>;
  /** What they're best known for, which picks the tab that opens first */
  knownForDepartment: string | null;
  fetchCreditsPage: FetchCreditsPage;
  className?: string;
}

const roles = {
  cast: { label: "Acting", caption: castCaption },
  crew: { label: "Crew", caption: crewCaption },
} as const;

/**
 * The movies and shows a person has worked on, newest first, with a tab for
 * their acting and one for their work behind the camera when they have both.
 * Each is marked with its state in the library, with who they played or what
 * they did under it.
 */
export function PersonCredits({
  credits,
  knownForDepartment,
  fetchCreditsPage,
  className,
}: PersonCreditsProps) {
  const shownRoles = (["cast", "crew"] as const).filter(
    (role) => credits[role].count > 0,
  );
  const [onlyRole] = shownRoles;
  const opensOnActing =
    shownRoles.includes("cast") &&
    (knownForDepartment === "Acting" || !shownRoles.includes("crew"));

  const grid = (role: TmdbCreditRole) => (
    <ItemGrid>
      <InfiniteItemGrid
        initialData={credits[role].firstPage}
        fetchPage={async (page) => fetchCreditsPage(role, page)}
        noItemsFoundMessage="No credits found."
        getItemCaption={roles[role].caption}
        totalItems={credits[role].count}
        isAnimated
      />
    </ItemGrid>
  );

  // Tabs only when they've both acted and worked behind the camera
  if (shownRoles.length < 2) {
    return (
      <section aria-label="Filmography" className={className}>
        <SectionHeading title="Filmography" />
        {onlyRole ? (
          grid(onlyRole)
        ) : (
          <p className="text-muted-foreground">No credits found.</p>
        )}
      </section>
    );
  }

  return (
    <section aria-label="Filmography" className={className}>
      <Tabs defaultValue={opensOnActing ? "cast" : "crew"} className="gap-0">
        <div className="flex flex-wrap items-center gap-x-6">
          <SectionHeading title="Filmography" />
          <TabsList variant="line" className="mb-4">
            {shownRoles.map((role) => (
              <TabsTrigger key={role} value={role} className="px-3">
                {roles[role].label}
                <span className="text-muted-foreground tabular-nums">
                  {credits[role].count}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {shownRoles.map((role) => (
          // Kept mounted when hidden, so switching back keeps what's loaded
          <TabsContent
            key={role}
            value={role}
            forceMount
            className="data-[state=inactive]:hidden"
          >
            {grid(role)}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}
