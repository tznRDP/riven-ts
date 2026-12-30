import { journeyFixtures } from "@repo/util-e2e";

import { expect, test } from "#playwright/integrated-fixtures.ts";

const { movie } = journeyFixtures.library;

test.use({ scenario: "e2e-library", signedInAs: "user" });

test("the tab says which page is open, also when going back and forward", async ({
  page,
}) => {
  const movieTitle = `Riven - ${movie.title} (${movie.year.toString()})`;

  await page.goto("/");
  await expect(page).toHaveTitle("Riven");

  await page.getByRole("link", { name: "Library" }).click();
  await expect(page).toHaveTitle("Riven - Library");

  await page
    .getByRole("main")
    .getByText(movie.title, { exact: true })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveTitle(movieTitle);

  await page.goBack();
  await expect(page).toHaveTitle("Riven - Library");

  await page.goBack();
  await expect(page).toHaveTitle("Riven");

  await page.goForward();
  await expect(page).toHaveTitle("Riven - Library");

  await page.goForward();
  await expect(page).toHaveTitle(movieTitle);
});
