import { expect, test } from "#playwright/integrated-fixtures.ts";
import { waitForHydration } from "#playwright/wait-for-hydration.ts";

test.use({
  signedInAs: "user",
  hasTouch: true,
  viewport: { width: 390, height: 844 },
});

test.beforeEach(async ({ page }) => {
  await page.goto("/profile");
  await waitForHydration(page.getByRole("button", { name: "Menu" }));
});

test("the menu leads to the other pages, and closes when the page changes", async ({
  page,
}) => {
  const button = page.getByRole("button", { name: "Menu" });
  const menu = page.getByRole("dialog", { name: "Menu" });

  await button.tap();
  await menu.getByRole("link", { name: "Library" }).tap();

  await expect(page).toHaveURL("/library");
  await expect(menu).toBeHidden();

  await button.tap();
  await expect(menu).toBeVisible();
  await page.goBack();

  await expect(page).toHaveURL("/profile");
  await expect(menu).toBeHidden();
});

test("the menu stays open while picking a theme", async ({ page }) => {
  const menu = page.getByRole("dialog", { name: "Menu" });
  const theme = menu.getByRole("radio", { name: "Amethyst Haze" });

  await page.getByRole("button", { name: "Menu" }).tap();
  await theme.tap();

  await expect(page.locator("html")).toHaveAttribute(
    "data-theme",
    "amethysthaze",
  );
  await expect(theme).toBeChecked();
});
