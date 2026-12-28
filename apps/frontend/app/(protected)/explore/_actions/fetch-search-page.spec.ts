import { expect, it, vi } from "vitest";

import { fetchSearchPage } from "./fetch-search-page.ts";

const mocks = vi.hoisted(() => {
  const query = vi
    .fn<() => Promise<unknown>>()
    .mockResolvedValue({ data: { search: { results: [], errors: [] } } });

  return { query, getClient: vi.fn<() => unknown>(() => ({ query })) };
});

vi.mock(import("#lib/graphql/client.ts"), () => ({
  getClient: mocks.getClient as never,
}));

it("asks for everything on the page with one client", async () => {
  await fetchSearchPage("fox", "all", 2);

  expect(mocks.query).toHaveBeenCalledTimes(2);
  expect(mocks.getClient).toHaveBeenCalledOnce();
});
