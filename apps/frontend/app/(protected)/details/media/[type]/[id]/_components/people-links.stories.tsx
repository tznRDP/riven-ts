import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { unrequestedShow } from "../media-details.fixtures.ts";
import { PeopleLinks } from "./people-links.tsx";

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / PeopleLinks",
  component: PeopleLinks,
  args: { people: unrequestedShow.createdBy ?? [] },
});

export const Default = meta.story();

Default.test(
  "Links each person to their page, between commas",
  async ({ canvas, canvasElement }) => {
    await expect(
      canvas
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toStrictEqual([
      ["Christian Linke", "/details/person/2140902"],
      ["Alex Yee", "/details/person/2140903"],
    ]);
    await expect(canvasElement).toHaveTextContent("Christian Linke, Alex Yee");
  },
);
