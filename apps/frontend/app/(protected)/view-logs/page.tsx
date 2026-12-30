import { LogsPage as LogsPageClient } from "./page.client";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Logs",
};

export default function LogsPage() {
  return <LogsPageClient />;
}
