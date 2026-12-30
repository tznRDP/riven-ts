import "#lib/styles/themes/all.css";
import "#lib/styles/globals.css";
import { Providers } from "#components/providers.tsx";

import { fontMono, fontSansSerif, fontSerif } from "./fonts.ts";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Riven",
    template: "%s - Riven",
  },
  description: "Riven",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`
        h-full antialiased
        ${fontSansSerif.variable}
        ${fontMono.variable}
        ${fontSerif.variable}
      `}
      suppressHydrationWarning
    >
      <head />
      {/* The poster icon look is set on <body> before hydration, like the theme on <html> */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
