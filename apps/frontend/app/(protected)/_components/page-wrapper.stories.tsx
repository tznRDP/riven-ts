import {
  Home,
  LayoutDashboard,
  Library,
  Search,
  CalendarDays,
  User,
} from "lucide-react";
import { DateTime } from "luxon";
import { expect, screen, waitFor, within } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { PageWrapper } from "#app/(protected)/_components/page-wrapper.tsx";
import { NotificationsProvider } from "#components/providers/notifications-provider.tsx";

const meta = preview.meta({
  title: "Components / PageWrapper",
  component: PageWrapper,
  args: {
    children: <p>Page content</p>,
    sidebarItems: [
      { href: "/", icon: <Home />, label: "Home" },
      { href: "/dashboard", icon: <LayoutDashboard />, label: "Dashboard" },
      { href: "/library", icon: <Library />, label: "Library" },
      { href: "/explore", icon: <Search />, label: "Explore" },
      { href: "/calendar", icon: <CalendarDays />, label: "Calendar" },
    ],
    menuItems: [{ href: "/profile", icon: <User />, label: "Profile" }],
    user: {
      banned: false,
      createdAt: DateTime.now().toJSDate(),
      email: "user@example.com",
      id: "user-id-123",
      emailVerified: true,
      name: "User Name",
      updatedAt: DateTime.now().toJSDate(),
    },
    userAgentHeader: "",
  },
  decorators: [
    (Story) => (
      <NotificationsProvider>
        <Story />
      </NotificationsProvider>
    ),
  ],
  parameters: {
    layout: "fullscreen",
  },
});

export const Default = meta.story();

export const OnPhone = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
});

OnPhone.test(
  "Has the search and the menu at the bottom of the screen",
  async ({ canvas }) => {
    const middle = globalThis.innerHeight / 2;

    for (const element of [
      canvas.getByRole("textbox", { name: "Search" }),
      canvas.getByRole("button", { name: "Menu" }),
    ]) {
      await expect(element).toBeVisible();
      await expect(element.getBoundingClientRect().top).toBeGreaterThan(middle);
    }
  },
);

OnPhone.test(
  "Opens the menu upwards, with the pages at the bottom",
  async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Menu" });

    await userEvent.click(button);

    const menu = within(await screen.findByRole("dialog", { name: "Menu" }));
    const [theme, pages] = [
      menu.getByRole("radiogroup", { name: "Theme" }),
      menu.getByRole("navigation", { name: "Main Navigation" }),
    ].map((element) => element.getBoundingClientRect());

    expect.assert(theme && pages);

    await expect(theme.bottom).toBeLessThan(pages.top);
    await waitFor(async () => {
      await expect(
        menu.getByRole("link", { name: "Calendar" }).getBoundingClientRect()
          .bottom,
      ).toBeLessThan(button.getBoundingClientRect().top);
    });
  },
);
