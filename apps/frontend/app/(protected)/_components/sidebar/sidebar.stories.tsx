import {
  CalendarDays,
  Home,
  Layers,
  LayoutDashboard,
  Library,
  Search,
  Settings,
  User,
} from "lucide-react";
import { DateTime } from "luxon";
import { expect, screen, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { NotificationsProvider } from "#components/providers/notifications-provider.tsx";

import { Sidebar } from "./sidebar.tsx";

const meta = preview.meta({
  title: "Components / Sidebar",
  component: Sidebar,
  args: {
    currentPath: "/",
    items: [
      { href: "/", icon: <Home />, label: "Home" },
      {
        href: "/dashboard",
        icon: <LayoutDashboard />,
        label: "Dashboard",
        hidden: true,
      },
      { href: "/library", icon: <Library />, label: "Library" },
      { href: "/explore", icon: <Search />, label: "Explore" },
      { href: "/calendar", icon: <CalendarDays />, label: "Calendar" },
    ],
    menuItems: [
      { href: "/profile", icon: <User />, label: "Profile" },
      { href: "/queues", icon: <Layers />, label: "Queues" },
      { href: "/settings", icon: <Settings />, label: "Settings" },
    ],
    user: {
      id: "1",
      banned: false,
      name: "John Doe",
      createdAt: DateTime.now().toJSDate(),
      updatedAt: DateTime.now().toJSDate(),
      email: "email@example.com",
      emailVerified: false,
    },
  },
  parameters: {
    layout: "fullscreen",
  },
  globals: {
    viewport: {
      value: "desktop",
    },
  },
  decorators: [
    (Story) => (
      <NotificationsProvider>
        <Story />
      </NotificationsProvider>
    ),
  ],
});

/** The user's menu, once it's there completely: it fades in, and takes the focus */
const findMenu = async () => {
  const element = await screen.findByRole("dialog", { name: "User menu" });

  await Promise.all(element.getAnimations().map(({ finished }) => finished));
  await expect(element).toHaveFocus();

  return within(element);
};

export const LoggedIn = meta.story();

LoggedIn.test(
  "Has the pages, apart from the hidden ones",
  async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual(["/", "/library", "/explore", "/calendar"]);
    await expect(canvas.getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  },
);

export const Menu = LoggedIn.extend({
  async play({ canvas, userEvent }) {
    await userEvent.click(canvas.getByRole("button", { name: "User menu" }));
  },
});

Menu.test("Has the user's pages, the themes and the way out", async () => {
  const menu = await findMenu();

  await expect(
    menu.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/profile", "/queues", "/settings"]);
  await expect(menu.getByRole("radiogroup", { name: "Theme" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Logout" })).toBeVisible();
});

Menu.test("Stays open while picking a theme", async ({ userEvent }) => {
  const menu = await findMenu();
  const theme = menu.getByRole("radio", { name: "Dark Matter" });

  await userEvent.click(theme);

  await expect(theme).toBeChecked();
  await expect(theme).toBeVisible();
});

Menu.test("Closes again", async ({ userEvent }) => {
  await findMenu();

  await userEvent.keyboard("{Escape}");

  await waitFor(async () => {
    await expect(
      screen.queryByRole("dialog", { name: "User menu" }),
    ).not.toBeInTheDocument();
  });
});

export const MenuOnItsPage = Menu.extend({
  args: {
    currentPath: "/settings/general",
  },
});

MenuOnItsPage.test("Marks the page that's open", async () => {
  const menu = await findMenu();

  await expect(menu.getByRole("link", { name: "Settings" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

export const LoggedOut = Menu.extend({
  args: {
    user: undefined,
  },
});

LoggedOut.test("Leads to the login page", async () => {
  const menu = await findMenu();

  await expect(menu.getByRole("link")).toHaveAttribute("href", "/login");
  await expect(
    menu.queryByRole("button", { name: "Logout" }),
  ).not.toBeInTheDocument();
});
