import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { LoadError } from "./load-error.tsx";

const meta = preview.meta({
  title: "Pages / Explore / Components / LoadError",
  component: LoadError,
  args: { message: "Unable to load this from TMDB right now." },
});

export const Default = meta.story();

Default.test("Loads the page again", async ({ canvas, userEvent }) => {
  await expect(
    canvas.getByText("Unable to load this from TMDB right now."),
  ).toBeVisible();

  await userEvent.click(canvas.getByRole("button", { name: "Retry" }));

  await expect(getRouter().refresh).toHaveBeenCalledOnce();
});
