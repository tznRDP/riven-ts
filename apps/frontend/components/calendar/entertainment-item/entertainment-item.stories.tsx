import { expect, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { EntertainmentItem } from "#components/calendar/entertainment-item/entertainment-item.tsx";

import type { CalendarEntry } from "#components/calendar/types.d.ts";

const meta = preview.meta({
  title: "Calendar / EntertainmentItem",
  component: EntertainmentItem,
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
});

const movie: CalendarEntry = {
  id: "0000-0000-0000-0000-0000",
  primaryExternalId: "603692",
  type: "movie",
  displayType: "movie",
  title: "John Wick: Chapter 4",
  name: "John Wick: Chapter 4",
  details: "Action, Thriller, Crime",
  posterPath: "https://image.tmdb.org/t/p/w500/vZloFAK7NmvMGKE7VkF5UHaz0I.jpg",
  releaseDate: "2023-03-24",
  state: "indexed",
};

const gameOfThrones = {
  title: "Game of Thrones",
  posterPath: "https://image.tmdb.org/t/p/w500/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg",
};

const episode: CalendarEntry = {
  id: "0000-0000-0000-0000-0001",
  primaryExternalId: "121361",
  type: "episode",
  displayType: "episode",
  title: "Winterfell",
  show: gameOfThrones,
  name: gameOfThrones.title,
  code: "S08E01",
  details: "Season premiere · Winterfell",
  posterPath: gameOfThrones.posterPath,
  releaseDate: "2019-04-14",
  seasonNumber: 8,
  number: 1,
  state: "indexed",
};

const season: CalendarEntry = {
  id: "0000-0000-0000-0000-0002",
  primaryExternalId: "121361",
  type: "season",
  displayType: "season",
  title: "Season 08",
  show: gameOfThrones,
  name: gameOfThrones.title,
  code: "S08",
  details: "Series finale · Full season",
  posterPath: gameOfThrones.posterPath,
  releaseDate: "2019-04-14",
  number: 8,
  totalEpisodes: 6,
  state: "indexed",
};

const show: CalendarEntry = {
  id: "0000-0000-0000-0000-0003",
  primaryExternalId: "371572",
  type: "show",
  displayType: "show",
  title: "Arcane",
  name: "Arcane",
  code: "S01E01-E03",
  details: "Series premiere · 3 episodes",
  posterPath: "https://image.tmdb.org/t/p/w500/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg",
  releaseDate: "2021-11-06",
  state: "indexed",
};

// Specials are in season 0
const special: CalendarEntry = {
  ...episode,
  id: "0000-0000-0000-0000-0004",
  displayType: "special",
  title: "The Last Watch",
  code: "Special",
  details: "The Last Watch",
  seasonNumber: 0,
};

export const Movie = meta.story({
  args: { item: movie },
});

Movie.test("Links to the movie", async ({ canvas }) => {
  await expect(
    canvas.getByRole("link", { name: /John Wick: Chapter 4/u }),
  ).toHaveAttribute("href", "/details/media/movie/603692");
});

export const Episode = meta.story({
  args: { item: episode },
});

Episode.test("Links to the episode on the show's page", async ({ canvas }) => {
  await expect(
    canvas.getByRole("link", { name: /Game of Thrones - S08E01/u }),
  ).toHaveAttribute("href", "/details/media/show/121361/seasons/8/episodes/1");
});

export const Season = meta.story({
  args: { item: season },
});

Season.test("Links to the season on the show's page", async ({ canvas }) => {
  await expect(canvas.getByRole("link", { name: /S08/u })).toHaveAttribute(
    "href",
    "/details/media/show/121361/seasons/8",
  );
});

export const Special = meta.story({
  args: { item: special },
});

Special.test("Links to the special like any episode", async ({ canvas }) => {
  await expect(canvas.getByRole("link", { name: /Special/u })).toHaveAttribute(
    "href",
    "/details/media/show/121361/seasons/0/episodes/1",
  );
});

export const Show = meta.story({
  args: { item: show },
});

export const Completed = meta.story({
  args: { item: { ...episode, state: "completed" } },
});

export const WithoutPoster = meta.story({
  args: { item: { ...movie, posterPath: null } },
});

export const Compact = meta.story({
  args: { item: episode, compact: true },
});

export const AllTypesCompact = meta.story({
  render: () => (
    <div className="flex flex-col gap-1">
      {[movie, show, season, episode, special].map((item) => (
        <EntertainmentItem key={item.id} item={item} compact />
      ))}
    </div>
  ),
});

export const LongMovieName = meta.story({
  args: {
    item: {
      ...movie,
      name: "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb",
    },
    compact: true,
  },
});

export const LongShowName = meta.story({
  args: {
    item: { ...show, name: "The Lord of the Rings: The Rings of Power" },
    compact: true,
  },
  render: (args) => (
    <div className="space-y-1">
      <div className="w-56">
        <EntertainmentItem {...args} />
      </div>
      <div className="w-32">
        <EntertainmentItem {...args} />
      </div>
    </div>
  ),
});

LongShowName.test(
  "Shows which episodes come out, however little room there is",
  async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link")) {
      const [code, ...others] = within(link)
        .getAllByText(/S01E01-E03/u)
        .filter((element) => element.checkVisibility());

      await expect(others).toHaveLength(0);
      await expect(code?.getBoundingClientRect().right).toBeLessThan(
        link.getBoundingClientRect().right,
      );
    }
  },
);

LongShowName.test(
  "Leaves out the dash after a name that's cut off",
  async ({ canvas }) => {
    const [link] = canvas.getAllByRole("link");

    if (!link) {
      throw new Error("There is no entry with room for both");
    }

    const name = within(link).getByText(/Rings of Power/u);
    const dash = within(name).getByText("-");

    await expect(dash.getBoundingClientRect().left).toBeGreaterThan(
      name.getBoundingClientRect().right,
    );
  },
);
