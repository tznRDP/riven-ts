import { expect, it } from "vitest";

import { isCurrentPage } from "./is-current-page.ts";

it.each([
  ["/", "/"],
  ["/library", "/library"],
  ["/settings/general", "/settings"],
  ["/queues/index/jobs/1", "/queues"],
])("finds %s to be open for the link to %s", (currentPath, href) => {
  expect(isCurrentPage(currentPath, href)).toBe(true);
});

it.each([
  ["/library", "/"],
  ["/", "/library"],
  ["/settings-of-another-kind", "/settings"],
])("doesn't find %s to be open for the link to %s", (currentPath, href) => {
  expect(isCurrentPage(currentPath, href)).toBe(false);
});
