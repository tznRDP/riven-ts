import { registerEnumType } from "type-graphql";

/** How getting a release picked by hand is going, keyed by its GraphQL names. */
export const ManualScrapeStatus = {
  IN_PROGRESS: "in-progress",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
  STOPPED: "stopped",
} as const;

export type ManualScrapeStatus =
  (typeof ManualScrapeStatus)[keyof typeof ManualScrapeStatus];

registerEnumType(ManualScrapeStatus, {
  name: "ManualScrapeStatus",
  description: "How getting a release picked by hand is going.",
  valuesConfig: {
    STOPPED: {
      description:
        "Riven stopped getting it, because another release was picked for the item, or the item was reset or removed.",
    },
  },
});
