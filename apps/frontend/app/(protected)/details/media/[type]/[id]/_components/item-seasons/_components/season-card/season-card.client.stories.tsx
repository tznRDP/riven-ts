import { expect, fn } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { api } from "#mocks/graphql.ts";

import { ON_SEASON_UPDATED } from "../../_subscriptions/on-season-updated.subscription.ts";
import { LiveSeasonCard } from "./season-card.client.tsx";

const meta = preview.meta({
  title: "Components / LiveSeasonCard",
  component: LiveSeasonCard,
  args: {
    mediaItemId: crypto.randomUUID(),
    title: "Season 1",
    href: "/details/media/show/371028/seasons/1",
    posterUrl:
      "https://artworks.thetvdb.com/banners/v4/season/830385/posters/6187fabf54442.jpg",
    episodeCount: 9,
    isAside: false,
    isOpen: false,
    onClick: fn(),
    initialSeason: {
      isRequested: true,
      state: "partially_completed" as const,
      completedEpisodeCount: 3,
    },
  },
  decorators: [
    // For the ring of the open one
    (Story) => (
      <div className="w-fit p-1">
        <Story />
      </div>
    ),
  ],
  beforeEach({ msw }) {
    msw.use(
      api.subscription(ON_SEASON_UPDATED, () => {
        // The season doesn't change
      }),
    );
  },
});

export const Default = meta.story();

Default.test(
  "Shows the season's state and completed episodes",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: /partially completed/iu }),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("progressbar", {
        name: /season 1 progress/iu,
        value: { max: 9, now: 3 },
      }),
    ).toBeInTheDocument();
  },
);

export const Open = meta.story({
  args: {
    href: "/details/media/show/371028",
    isOpen: true,
  },
});

Open.test("Says that the season is open", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: /season 1/iu, expanded: true }),
  ).toBeVisible();
});

export const Aside = meta.story({
  args: {
    isAside: true,
  },
});

export const Unrequested = meta.story({
  args: {
    initialSeason: {
      isRequested: false,
      state: "indexed" as const,
      completedEpisodeCount: 0,
    },
  },
});

Unrequested.test("Shows the season as unrequested", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("status", { name: /unrequested/iu }),
  ).toBeInTheDocument();
});

export const StateChanged = meta.story({
  beforeEach({ args, msw }) {
    msw.use(
      api.subscription(ON_SEASON_UPDATED, ({ subscription }) => {
        if (subscription.variables.id !== args.mediaItemId) {
          subscription.error([
            { message: `Invalid id parameter: ${subscription.variables.id}` },
          ]);

          return;
        }

        subscription.publish({
          data: {
            seasonUpdated: {
              __typename: "Season",
              state: "completed",
              completedEpisodeCount: 9,
            },
          },
        });
      }),
    );
  },
});

StateChanged.test(
  "Shows the latest state and completed episodes from the subscription",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: /^completed$/iu }),
    ).toBeInTheDocument();

    await expect(
      canvas.getByRole("progressbar", {
        name: /season 1 progress/iu,
        value: { max: 9, now: 9 },
      }),
    ).toBeInTheDocument();
  },
);
