import { expect, it } from "vitest";

import {
  describeFailedDownload,
  getDownloaderName,
} from "./describe-failed-download.ts";

it.for([
  {
    failure: { statusCode: 202, reason: "It was in the queued state" },
    description:
      "TorBox doesn't have the release ready, as it isn't cached there.",
  },
  {
    failure: { statusCode: 404, reason: "NOT_FOUND" },
    description:
      "TorBox couldn't find the release (404). Try it again later, or select another.",
  },
  {
    failure: { statusCode: 451 },
    description: "TorBox can't offer the release for legal reasons (451).",
  },
  {
    failure: { statusCode: 500, reason: "Database error" },
    description: "TorBox couldn't get the release (500): Database error.",
  },
  {
    failure: { statusCode: 403, reason: "Is your plan still active?" },
    description:
      "TorBox couldn't get the release (403): Is your plan still active?",
  },
  {
    failure: { statusCode: 503 },
    description: "TorBox couldn't get the release (503).",
  },
])(
  "says what $failure.statusCode comes down to",
  ({ failure, description }) => {
    expect(
      describeFailedDownload("TorBox", { success: false, ...failure }),
    ).toBe(description);
  },
);

it("names the plugin when it has no providers of its own", () => {
  expect(getDownloaderName("@repo/plugin-test", "torbox")).toBe("TorBox");
  expect(getDownloaderName("@repo/plugin-test", null)).toBe(
    "@repo/plugin-test",
  );
});
