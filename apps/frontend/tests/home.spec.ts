import { expect, test } from "#playwright/fixtures.ts";

test.use({ signedInAs: "user" });

// Stays mocked: the baseline scenario seeds no items with files, so Riven's recentlyAdded returns [] there
test("shows what's recently added", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("link", { name: "Arcane TV • 2024" }),
  ).toBeVisible();
});
