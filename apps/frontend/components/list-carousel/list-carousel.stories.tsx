import { faker } from "@faker-js/faker";
import { ListChecks, Loader2, Trash } from "lucide-react";
import { expect, fn } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { ListCarouselSkeleton } from "#components/list-carousel/list-carousel-skeleton.tsx";
import { ListCarouselSuspenseError } from "#components/list-carousel/list-carousel-suspense-error.tsx";
import { ListCarousel } from "#components/list-carousel/list-carousel.tsx";
import { CardSelectionProvider } from "#components/providers/card-selection-provider.tsx";
import { createMediaItemStatesHandler } from "#mocks/handlers/media-item-states.handler.ts";

const meta = preview.meta({
  title: "Components / ListCarousel",
  component: ListCarousel,
  subcomponents: {
    ListCarouselSkeleton,
    ListCarouselSuspenseError,
  },
  parameters: {
    layout: "padded",
  },
  decorators: [
    (Story) => (
      <CardSelectionProvider
        actions={[
          {
            label: "Reset",
            icon: ListChecks,
            handleClick: fn(),
          },
          {
            label: "Retry",
            icon: Loader2,
            handleClick: fn(),
          },
          {
            label: "Remove",
            icon: Trash,
            variant: "destructive",
            handleClick: fn(),
          },
        ]}
      >
        <div className="mx-12">
          <Story />
        </div>
      </CardSelectionProvider>
    ),
  ],
});

export const Default = meta.story({
  args: {
    items: Array.from({ length: 10 }).map((_, i) => ({
      id: (i + 1).toString(),
      title: `Item ${(i + 1).toString()}`,
      posterUrl: faker.image.url(),
      type: faker.helpers.arrayElement(["movie", "show"]),
      year: 2021,
    })),
  },
});

Default.test(
  "Leaves room for the borders around its posters",
  async ({ canvas }) => {
    const [firstPoster] = canvas.getAllByRole("link");

    expect.assert(firstPoster);

    const row = firstPoster.closest("[data-slot=carousel-content]");

    expect.assert(row);

    const box = row.getBoundingClientRect();
    const poster = firstPoster.getBoundingClientRect();

    await expect(poster.left - box.left).toBeGreaterThanOrEqual(1);
    await expect(poster.top - box.top).toBeGreaterThanOrEqual(1);
    await expect(box.bottom - poster.bottom).toBeGreaterThanOrEqual(1);
  },
);

export const WithLibraryItems = meta.story({
  args: {
    items: [
      {
        id: "603",
        title: "The Matrix",
        posterUrl: faker.image.url(),
        type: "movie",
        year: 1999,
      },
      {
        id: "371028",
        title: "Arcane",
        posterUrl: faker.image.url(),
        type: "show",
        year: 2021,
      },
      {
        id: "604",
        title: "The Matrix Reloaded",
        posterUrl: faker.image.url(),
        type: "movie",
        year: 2003,
      },
    ],
  },
  beforeEach({ msw }) {
    msw.use(
      createMediaItemStatesHandler([
        {
          __typename: "Movie",
          id: "riven-movie",
          type: "movie",
          state: "completed",
          isRequested: true,
          primaryExternalId: "603",
        },
        {
          __typename: "Show",
          id: "riven-show",
          type: "show",
          state: "partially_completed",
          isRequested: true,
          primaryExternalId: "371028",
        },
      ]),
    );
  },
});

WithLibraryItems.test(
  "Marks the posters of the items in the library",
  async ({ canvas }) => {
    await expect(await canvas.findByTitle("Completed")).toBeVisible();
    await expect(await canvas.findByTitle("Partially Completed")).toBeVisible();
    await expect(canvas.getAllByTitle(/Completed/u)).toHaveLength(2);
  },
);

export const Loading = meta.story({
  render: () => <ListCarouselSkeleton />,
});

export const FetchError = meta.story({
  render: () => (
    <ListCarouselSuspenseError
      error={new Error("Failed to load items")}
      resetErrorBoundary={fn()}
    />
  ),
});
