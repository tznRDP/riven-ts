import { expect, it } from "vitest";

import { formatReleaseSize } from "./format-release-size.ts";

it.for([
  { bytes: 62_598_440_550, expected: "58.3 GiB" },
  { bytes: 1024 ** 3, expected: "1 GiB" },
  { bytes: 734_003_200, expected: "700 MiB" },
  { bytes: 1000, expected: "1 MiB" },
])("gives $bytes bytes as $expected", ({ bytes, expected }) => {
  expect(formatReleaseSize(bytes)).toBe(expected);
});
