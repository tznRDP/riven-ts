import { countBy } from "es-toolkit";

import type { ConfirmCopy } from "#app/(protected)/queues/[queueName]/_utilities/action-copy.ts";

/** What can be done to the items that are selected. */
export type LibraryAction = "retry" | "reset" | "remove";

/** An action that's running, and how many of its items have been done. */
export interface LibraryActionProgress {
  action: LibraryAction;
  done: number;
  total: number;
}

export interface LibraryActionResult {
  succeeded: readonly string[];
  failed: readonly { id: string; reason: string }[];
}

interface LibraryActionToast {
  kind: "success" | "warning" | "error";
  title: string;
  description?: string;
}

const verbs = {
  retry: { doing: "Retrying", done: "Retrying", failed: "Couldn't retry" },
  reset: { doing: "Resetting", done: "Reset", failed: "Couldn't reset" },
  remove: { doing: "Deleting", done: "Deleted", failed: "Couldn't delete" },
} as const satisfies Record<LibraryAction, object>;

/** "1 item" or "1,234 items". */
export const itemCountLabel = (count: number) =>
  `${count.toLocaleString()} ${count === 1 ? "item" : "items"}`;

export function resetConfirmCopy(count: number): ConfirmCopy {
  return {
    title: `Reset ${itemCountLabel(count)}?`,
    description: `This removes ${count === 1 ? "its" : "their"} files and releases, and Riven starts over. To keep the files and only look for what's missing, use Retry.`,
    confirmLabel: `Reset ${itemCountLabel(count)}`,
  };
}

export function removeConfirmCopy(count: number): ConfirmCopy {
  return {
    title: `Delete ${itemCountLabel(count)}?`,
    description: `This removes ${count === 1 ? "it and its" : "them and their"} files from your library. You can't undo this.`,
    confirmLabel: `Delete ${itemCountLabel(count)}`,
  };
}

/** How far along an action is. It only counts once some items have been done. */
export const progressLabel = ({ action, done, total }: LibraryActionProgress) =>
  done === 0
    ? `${verbs[action].doing}…`
    : `${verbs[action].doing} ${done.toLocaleString()} of ${total.toLocaleString()}`;

/** Why Riven refused the items, e.g. "Nothing is missing (8) · It's paused (2)". */
function describeFailures(failed: LibraryActionResult["failed"]) {
  const reasons = Object.entries(countBy(failed, ({ reason }) => reason));

  return reasons
    .map(([reason, count]) =>
      reasons.length === 1 ? reason : `${reason} (${count.toLocaleString()})`,
    )
    .join(" · ");
}

/** The toast for what an action came to. Riven may have refused some of the items. */
export function actionResultToast(
  action: LibraryAction,
  { succeeded, failed }: LibraryActionResult,
): LibraryActionToast {
  const { done, failed: couldNot } = verbs[action];
  const total = itemCountLabel(succeeded.length + failed.length);

  if (failed.length === 0) {
    return { kind: "success", title: `${done} ${total}` };
  }

  if (succeeded.length === 0) {
    return {
      kind: "error",
      title: `${couldNot} ${total}`,
      description: describeFailures(failed),
    };
  }

  return {
    kind: "warning",
    title: `${done} ${succeeded.length.toLocaleString()} of ${total}`,
    description: `The rest: ${describeFailures(failed)}`,
  };
}
