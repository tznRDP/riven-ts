import { faker } from "@faker-js/faker";
import { expect, waitFor } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { ListItem } from "#components/list-item/list-item.tsx";
import { CardSelectionProvider } from "#components/providers/card-selection-provider.tsx";

const meta = preview.meta({
  title: "Components / List Item",
  component: ListItem,
  decorators: [
    (Story) => (
      <CardSelectionProvider>
        <div className="w-48">
          <Story />
        </div>
      </CardSelectionProvider>
    ),
  ],
});

export const Default = meta.story({
  args: {
    mediaItem: {
      id: "1",
      title: "The Matrix",
      posterUrl: faker.image.url(),
      type: "movie",
      year: 1999,
    },
  },
});

export const WithBadge = Default.extend({
  args: {
    badge: {
      text: "New",
      variant: "success",
    },
  },
});

export const WithHref = Default.extend({
  args: {
    href: `/details/media/movie/1`,
  },
});

WithHref.test("Links to the correct page", async ({ args, canvas }) => {
  const link = await canvas.findByRole("link");

  await expect(link).toHaveAttribute("href", args.href);
});

export const NotRequestable = Default.extend({
  args: {
    mediaItem: {
      id: "tmdb-1",
      title: "Show Without A TVDB ID",
      posterUrl: faker.image.url(),
      type: "show",
      year: 2024,
      isRequestable: false,
    },
    href: `/details/media/show/tmdb-1`,
  },
});

NotRequestable.test(
  "Does not link to a details page, and shows a badge",
  async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
    await expect(await canvas.findByText("Not requestable")).toBeVisible();
  },
);

export const Selectable = Default.extend({
  args: {
    isSelectable: true,
    href: `/details/media/movie/1`,
  },
});

Selectable.test(
  "Is selected with its checkbox, and from then on with a click anywhere",
  async ({ canvas, userEvent }) => {
    const checkbox = canvas.getByRole("checkbox", {
      name: "Select The Matrix",
    });

    await userEvent.click(checkbox);
    await waitFor(async () => expect(checkbox).toBeChecked());

    await userEvent.click(canvas.getByRole("link"));
    await waitFor(async () => expect(checkbox).not.toBeChecked());
  },
);

export const InLibrary = Default.extend({
  args: {
    mediaItem: {
      id: "603",
      title: "The Matrix",
      posterUrl: faker.image.url(),
      type: "movie",
      year: 1999,
      state: "completed",
    },
  },
});

InLibrary.test("Marks the poster with the item's state", async ({ canvas }) => {
  await expect(await canvas.findByTitle("Completed")).toBeVisible();
});

export const PartlyInLibrary = Default.extend({
  args: {
    mediaItem: {
      id: "371028",
      title: "Arcane",
      posterUrl: faker.image.url(),
      type: "show",
      year: 2021,
      state: "partially_completed",
    },
  },
});

PartlyInLibrary.test(
  "Marks the poster as partly completed",
  async ({ canvas }) => {
    await expect(await canvas.findByTitle("Partially Completed")).toBeVisible();
  },
);

Default.test(
  "Shows no marker when the item isn't in the library",
  async ({ canvas }) => {
    await expect(await canvas.findByText("The Matrix")).toBeVisible();
    await expect(canvas.queryByTitle("Completed")).not.toBeInTheDocument();
  },
);

export const Person = Default.extend({
  args: {
    mediaItem: {
      id: "130640",
      title: "Hailee Steinfeld",
      posterUrl: faker.image.url(),
      type: "person",
      profession: "Actress",
    },
    href: "/details/person/130640",
  },
});

Person.test("Says what they're best known as", async ({ canvas }) => {
  await expect(
    canvas.getByRole("link", { name: /Hailee Steinfeld.*Actress/u }),
  ).toBeVisible();
});

export const Studio = Default.extend({
  args: {
    mediaItem: {
      id: "41077",
      title: "A24",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/nxUlI9IPiieWnzHviapG0akZkz8.png",
      type: "company",
    },
    href: "/explore?studio=41077",
  },
});

Studio.test("Links to what the studio made", async ({ canvas }) => {
  await expect(
    canvas.getByRole("link", { name: /A24.*Studio/u }),
  ).toHaveAttribute("href", "/explore?studio=41077");
});
