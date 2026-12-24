import { describe, expect, it } from "vitest";

import {
  actionResultToast,
  itemCountLabel,
  progressLabel,
  removeConfirmCopy,
  resetConfirmCopy,
} from "./library-action-copy.ts";

const refuse = (id: string, reason: string) => ({ id, reason });

it("counts items", () => {
  expect(itemCountLabel(1)).toBe("1 item");
  expect(itemCountLabel(0)).toBe("0 items");
  expect(itemCountLabel(1234)).toBe("1,234 items");
});

it("asks before removing files, or the items themselves", () => {
  expect(resetConfirmCopy(2)).toMatchObject({
    title: "Reset 2 items?",
    confirmLabel: "Reset 2 items",
  });
  expect(removeConfirmCopy(1)).toStrictEqual({
    title: "Delete 1 item?",
    description:
      "This removes it and its files from your library. You can't undo this.",
    confirmLabel: "Delete 1 item",
  });
});

it("says how far along an action is, once some items have been done", () => {
  expect(progressLabel({ action: "retry", done: 0, total: 3 })).toBe(
    "Retrying…",
  );
  expect(progressLabel({ action: "remove", done: 25, total: 1200 })).toBe(
    "Deleting 25 of 1,200",
  );
});

describe("the toast for what an action came to", () => {
  it("is good news when it worked for every item", () => {
    expect(
      actionResultToast("retry", { succeeded: ["1", "2"], failed: [] }),
    ).toStrictEqual({ kind: "success", title: "Retrying 2 items" });
  });

  it("says why it didn't work for some", () => {
    expect(
      actionResultToast("retry", {
        succeeded: ["1", "2"],
        failed: [
          refuse("3", "Nothing is missing"),
          refuse("4", "It's paused"),
          refuse("5", "Nothing is missing"),
        ],
      }),
    ).toStrictEqual({
      kind: "warning",
      title: "Retrying 2 of 5 items",
      description: "The rest: Nothing is missing (2) · It's paused (1)",
    });
  });

  it("says why it didn't work for any", () => {
    expect(
      actionResultToast("reset", {
        succeeded: [],
        failed: [
          refuse("1", "Riven can't be reached"),
          refuse("2", "Riven can't be reached"),
        ],
      }),
    ).toStrictEqual({
      kind: "error",
      title: "Couldn't reset 2 items",
      description: "Riven can't be reached",
    });
  });
});
