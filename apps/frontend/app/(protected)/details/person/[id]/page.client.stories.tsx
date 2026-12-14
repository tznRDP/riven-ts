import { expect, fn, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { createMediaItemStatesHandler } from "#mocks/handlers/media-item-states.handler.ts";

import { toCreditItems } from "./_components/person-credit-items.ts";
import { PersonPage } from "./page.client.tsx";
import {
  christianLinke,
  haileeSteinfeld,
  inLibrary,
} from "./person.fixtures.ts";

import type { TmdbCreditRole } from "#app/_types/__generated__/graphql.ts";

const meta = preview.meta({
  title: "Pages / PersonDetails",
  component: PersonPage,
  args: {
    data: haileeSteinfeld,
    fetchCreditsPage: fn((_role: TmdbCreditRole, _page: number) =>
      Promise.resolve(toCreditItems([])),
    ),
  },
  beforeEach({ msw }) {
    msw.use(createMediaItemStatesHandler(inLibrary));
  },
});

/** The backdrop the banner opens with: its own background */
const bannerBackdropOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLElement>('[data-slot="hero-banner"]')?.style
    .backgroundImage;

export const Default = meta.story();

Default.test(
  "Opens the banner on the backdrop of what they're best known for",
  async ({ args, canvasElement }) => {
    const [bestKnown] = args.data.backdropUrls;

    expect.assert(bestKnown);

    await expect(bannerBackdropOf(canvasElement)).toBe(`url("${bestKnown}")`);
  },
);

Default.test(
  "Shows who the person is, what they're known as, and how old they are",
  async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Hailee Steinfeld" }),
    ).toBeVisible();
    await expect(
      canvas.getByText(/^Born 11 Dec 1996 \(age \d+\)$/u).parentElement,
    ).toHaveTextContent(
      /^Actress•Born 11 Dec 1996 \(age \d+\)•Los Angeles, California, USA$/u,
    );
    await expect(canvas.getByText(/an American actress/u)).toBeVisible();
  },
);

Default.test("Links to them on IMDb and TMDB", async ({ canvas }) => {
  await expect(canvas.getByRole("link", { name: "IMDb" })).toHaveAttribute(
    "href",
    "https://www.imdb.com/name/nm1500102/",
  );
  await expect(canvas.getByRole("link", { name: "TMDB" })).toHaveAttribute(
    "href",
    "https://www.themoviedb.org/person/1500102",
  );
});

Default.test(
  "Lists everything they've worked on, with a tab for each kind",
  async ({ canvas }) => {
    const filmography = within(
      canvas.getByRole("region", { name: "Filmography" }),
    );

    await expect(
      filmography.getAllByRole("tab").map(({ textContent }) => textContent),
    ).toStrictEqual(["Acting13", "Crew1"]);
    await expect(
      within(filmography.getByRole("tabpanel")).getAllByRole("link"),
    ).toHaveLength(13);
  },
);

// A visit that picked a different order for the banner's backdrops, as each visit does
export const ShuffledBackdrops = meta.story({
  args: { backdrops: haileeSteinfeld.backdropUrls.toReversed() },
});

ShuffledBackdrops.test(
  "Opens the banner on the first of the backdrops picked for the visit",
  async ({ args, canvasElement }) => {
    const [first] = args.backdrops ?? [];

    expect.assert(first);

    await expect(bannerBackdropOf(canvasElement)).toBe(`url("${first}")`);
  },
);

// Someone who has only worked behind the camera, with little else on TMDB
export const BehindTheCamera = meta.story({
  args: { data: christianLinke },
});

BehindTheCamera.test(
  "Leaves out what TMDB doesn't know about them",
  async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Christian Linke" }),
    ).toBeVisible();
    await expect(canvas.getByText("Writer")).toBeVisible();
    await expect(canvas.queryByText(/^Born/u)).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole("link", { name: "IMDb" }),
    ).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "TMDB" })).toBeVisible();
  },
);
