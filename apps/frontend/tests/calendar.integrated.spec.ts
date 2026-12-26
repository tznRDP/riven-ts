import { DateTime } from "luxon";

import { expect, test } from "#playwright/integrated-fixtures.ts";
import { waitForHydration } from "#playwright/wait-for-hydration.ts";

test.use({ scenario: "e2e-library", signedInAs: "user" });

test("goes back through the months, and then to where it was opened", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Calendar" }).click();

  const thisMonth = DateTime.now().toFormat("LLLL yyyy");
  const nextMonth = DateTime.now().plus({ months: 1 }).toFormat("LLLL yyyy");
  const next = page.getByRole("button", { name: "Next month" });
  const monthNamed = (name: string) =>
    page.getByRole("heading", { level: 1, name });

  await expect(monthNamed(thisMonth)).toBeVisible();

  await waitForHydration(next);
  await next.click();

  await expect(page).toHaveURL(/month=/u);
  await expect(monthNamed(nextMonth)).toBeVisible();

  await page.goBack();

  await expect(monthNamed(thisMonth)).toBeVisible();

  await page.goBack();

  await expect(page).toHaveURL("/");
});
