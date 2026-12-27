import { waitForHydration } from "./wait-for-hydration.ts";

import type { Page } from "@playwright/test";

/** Opens the menu behind the user's picture in the sidebar. */
export const openUserMenu = async (page: Page) => {
  const button = page.getByRole("button", { name: "User menu" });

  await waitForHydration(button);
  await button.click();

  return page.getByRole("dialog", { name: "User menu" });
};
