import { Home, Layers, LayoutDashboard, Library, User } from "lucide-react";
import { DateTime } from "luxon";
import { expect, screen, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { PhoneMenu } from "./phone-menu.tsx";

const meta = preview.meta({
  title: "Components / PhoneMenu",
  component: PhoneMenu,
  args: {
    currentPath: "/library",
    items: [
      { href: "/", icon: <Home />, label: "Home" },
      {
        href: "/dashboard",
        icon: <LayoutDashboard />,
        label: "Dashboard",
        hidden: true,
      },
      { href: "/library", icon: <Library />, label: "Library" },
      { href: "/profile", icon: <User />, label: "Profile" },
      { href: "/queues", icon: <Layers />, label: "Queues" },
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
  globals: { viewport: { value: "mobile1", isRotated: false } },
  decorators: [
    (Story) => (
      <div className="flex justify-end">
        <Story />
      </div>
    ),
  ],
  async play({ canvas, userEvent }) {
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
  },
});

/** The menu, once it's there completely: it fades in, and takes the focus */
const findMenu = async () => {
  const element = await screen.findByRole("dialog", { name: "Menu" });

  await Promise.all(element.getAnimations().map(({ finished }) => finished));
  await expect(element).toHaveFocus();

  return within(element);
};

export const LoggedIn = meta.story();

LoggedIn.test("Has every page the user can open, once", async () => {
  const menu = await findMenu();

  await expect(
    menu.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/profile", "/", "/library", "/queues"]);
  await expect(menu.getByRole("link", { name: "Library" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

LoggedIn.test(
  "Has the user's profile, the themes and the way out",
  async ({ userEvent }) => {
    const menu = await findMenu();

    await expect(
      menu.getByRole("link", { name: /John Doe.*Profile/u }),
    ).toHaveAttribute("href", "/profile");
    await expect(menu.getByRole("button", { name: "Logout" })).toBeVisible();

    await userEvent.click(menu.getByRole("button", { name: "Change Theme" }));

    await expect(
      await screen.findByRole("menuitem", { name: "Dark Matter" }),
    ).toBeInTheDocument();
  },
);

LoggedIn.test("Closes again", async ({ userEvent }) => {
  await findMenu();

  await userEvent.keyboard("{Escape}");

  await waitFor(async () => {
    await expect(
      screen.queryByRole("dialog", { name: "Menu" }),
    ).not.toBeInTheDocument();
  });
});

export const LoggedOut = meta.story({
  args: {
    user: undefined,
  },
});

LoggedOut.test("Leads to the login page", async () => {
  const menu = await findMenu();

  await expect(menu.getByRole("link", { name: /Login/u })).toHaveAttribute(
    "href",
    "/login",
  );
  await expect(
    menu.queryByRole("button", { name: "Logout" }),
  ).not.toBeInTheDocument();
});
