import { expect, it } from "vitest";

import { getDebridServiceName } from "./debrid-service-name.ts";

it.for([
  ["torbox", "TorBox"],
  ["RealDebrid", "Real-Debrid"],
  ["somethingnew", "somethingnew"],
] as const)("writes %s as %s", ([provider, name]) => {
  expect(getDebridServiceName(provider)).toBe(name);
});
