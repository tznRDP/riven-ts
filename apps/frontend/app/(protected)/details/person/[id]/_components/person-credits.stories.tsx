import { expect, fn, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { createMediaItemStatesHandler } from "#mocks/handlers/media-item-states.handler.ts";

import {
  christianLinke,
  creditsOf,
  haileeSteinfeld,
  inLibrary,
  moreActing,
} from "../person.fixtures.ts";
import { toCreditItems } from "./person-credit-items.ts";
import { PersonCredits } from "./person-credits.tsx";

import type { TmdbCreditRole } from "#app/_types/__generated__/graphql.ts";

const meta = preview.meta({
  title: "Pages / PersonDetails / Components / PersonCredits",
  component: PersonCredits,
  args: {
    credits: creditsOf(haileeSteinfeld),
    knownForDepartment: haileeSteinfeld.knownForDepartment,
    fetchCreditsPage: fn((_role: TmdbCreditRole, _page: number) =>
      Promise.resolve(toCreditItems([])),
    ),
  },
  beforeEach({ msw }) {
    msw.use(createMediaItemStatesHandler(inLibrary));
  },
});

export const Default = meta.story();

Default.test(
  "Opens on what they've acted in, newest first, with who they played",
  async ({ canvas }) => {
    await expect(
      canvas.getByRole("tab", { name: "Acting 13", selected: true }),
    ).toBeVisible();

    const acting = within(canvas.getByRole("tabpanel", { name: /acting/iu }));
    const links = acting.getAllByRole("link");

    await expect(links).toHaveLength(13);
    await expect(
      links.slice(0, 4).map((link) => link.getAttribute("href")),
    ).toStrictEqual([
      "/details/media/movie/1500201",
      "/details/media/movie/1500202",
      "/details/media/show/1500203",
      "/details/media/show/371028",
    ]);
    await expect(
      acting.getByRole("link", { name: /arcane/iu }).nextElementSibling,
    ).toHaveTextContent("as Vi (voice)");
  },
);

Default.test("Marks what's already in the library", async ({ canvas }) => {
  const acting = within(canvas.getByRole("tabpanel", { name: /acting/iu }));

  await expect(
    await within(acting.getByRole("link", { name: /arcane/iu })).findByText(
      "Completed",
    ),
  ).toBeInTheDocument();
  await expect(
    within(acting.getByRole("link", { name: /^sinners/iu })).queryByText(
      "Completed",
    ),
  ).not.toBeInTheDocument();
});

Default.test(
  "Shows their work behind the camera on the Crew tab",
  async ({ canvas, userEvent }) => {
    // The markers are the last thing to load
    await canvas.findAllByText("Completed");

    const crewTab = canvas.getByRole("tab", { name: "Crew 1" });

    await userEvent.click(crewTab);

    const crew = within(canvas.getByRole("tabpanel", { name: /crew/iu }));

    await expect(
      crew.getByRole("link", { name: /dickinson/iu }).nextElementSibling,
    ).toHaveTextContent("Executive Producer");
    await expect(
      canvas.queryByRole("tabpanel", { name: /acting/iu }),
    ).not.toBeInTheDocument();

    // Whether the focused tab shows its ring differs from run to run
    crewTab.blur();
  },
);

// Someone best known for their work behind the camera, who has acted too
export const KnownForDirecting = meta.story({
  args: { knownForDepartment: "Directing" },
});

KnownForDirecting.test("Opens on the Crew tab", async ({ canvas }) => {
  await expect(
    canvas.getByRole("tab", { name: "Crew 1", selected: true }),
  ).toBeVisible();
});

// Someone who has only worked behind the camera
export const BehindTheCamera = meta.story({
  args: {
    credits: creditsOf(christianLinke),
    knownForDepartment: christianLinke.knownForDepartment,
  },
});

BehindTheCamera.test(
  "Lists their work without tabs, with what they did",
  async ({ canvas }) => {
    await expect(canvas.queryByRole("tablist")).not.toBeInTheDocument();
    await expect(
      canvas.getByRole("link", { name: /arcane/iu }).nextElementSibling,
    ).toHaveTextContent("Creator, Writer, Executive Producer");
  },
);

// Someone with more credits than fit on the first page
export const MoreToLoad = meta.story({
  args: {
    credits: {
      ...creditsOf(haileeSteinfeld),
      cast: {
        count: haileeSteinfeld.castCount + moreActing.length,
        firstPage: toCreditItems(haileeSteinfeld.cast),
      },
    },
    fetchCreditsPage: fn((role: TmdbCreditRole, page: number) =>
      Promise.resolve(
        toCreditItems(role === "cast" && page === 2 ? moreActing : []),
      ),
    ),
  },
});

MoreToLoad.test(
  "Loads the rest of their credits, then offers no more",
  async ({ args, canvas, userEvent }) => {
    await canvas.findAllByText("Completed");

    const acting = within(canvas.getByRole("tabpanel", { name: /acting/iu }));

    await userEvent.click(acting.getByRole("button", { name: /load more/iu }));

    await expect(
      await acting.findByRole("link", { name: /begin again/iu }),
    ).toBeInTheDocument();
    await expect(args.fetchCreditsPage).toHaveBeenCalledOnce();
    await expect(args.fetchCreditsPage).toHaveBeenCalledWith("cast", 2);
    await waitFor(async () => {
      await expect(
        acting.queryByRole("button", { name: /load more|loading/iu }),
      ).not.toBeInTheDocument();
    });
    await expect(acting.getAllByRole("link")).toHaveLength(15);
  },
);

// TMDB lists no credits for some people
export const NoCredits = meta.story({
  args: {
    credits: {
      cast: { count: 0, firstPage: new Map() },
      crew: { count: 0, firstPage: new Map() },
    },
  },
});

NoCredits.test("Says it has none to show", async ({ canvas }) => {
  await expect(canvas.getByText("No credits found.")).toBeVisible();
  await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
});
