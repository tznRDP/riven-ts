import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { CollectionBanner } from "./collection-banner.tsx";

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / CollectionBanner",
  component: CollectionBanner,
  args: {
    id: "477208",
    name: "It Collection",
    backdropUrl:
      "https://image.tmdb.org/t/p/original/qVGpxnjrGlHaSTCqTQI6viBDSfp.jpg",
  },
  decorators: [
    (Story) => (
      <div className="w-160">
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story();

Default.test("Links to the collection's page", async ({ canvas }) => {
  await expect(
    canvas.getByRole("link", { name: /it collection/iu }),
  ).toHaveAttribute("href", "/details/collection/477208");
});

// TMDB has no backdrop for some collections
export const WithoutBackdrop = meta.story({
  args: { backdropUrl: null },
});
