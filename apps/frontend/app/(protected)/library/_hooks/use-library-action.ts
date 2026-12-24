"use client";

import { chunk } from "es-toolkit";
import { useState } from "react";
import { toast } from "sonner";

import { catchThrownErrors } from "#app/(protected)/queues/[queueName]/_utilities/action-toasts.ts";

import { removeLibraryItems } from "../_actions/remove-library-items.action.ts";
import { resetLibraryItems } from "../_actions/reset-library-items.action.ts";
import { retryLibraryItems } from "../_actions/retry-library-items.action.ts";
import { libraryItemBatchSize } from "../_schemas/library-item-batch.schema.ts";
import { actionResultToast } from "../_utilities/library-action-copy.ts";

import type {
  LibraryAction,
  LibraryActionProgress,
  LibraryActionResult,
} from "../_utilities/library-action-copy.ts";

const actions = {
  retry: catchThrownErrors(retryLibraryItems),
  reset: catchThrownErrors(resetLibraryItems),
  remove: catchThrownErrors(removeLibraryItems),
} as const satisfies Record<LibraryAction, unknown>;

/**
 * Does something to many library items, a batch at a time so it can say how far
 * along it is, and toasts what it came to.
 */
export function useLibraryAction() {
  const [running, setRunning] = useState<LibraryActionProgress | null>(null);

  const run = async (
    action: LibraryAction,
    ids: string[],
  ): Promise<LibraryActionResult> => {
    const succeeded: string[] = [];
    const failed: { id: string; reason: string }[] = [];

    for (const mediaItemIds of chunk(ids, libraryItemBatchSize)) {
      const done = succeeded.length + failed.length;

      setRunning({ action, done, total: ids.length });

      const { data, serverError } = await actions[action]({ mediaItemIds });

      if (!data) {
        // Riven can't be reached, say, so the rest would only fail as well
        failed.push(
          ...ids.slice(done).map((id) => ({
            id,
            reason: serverError ?? "Something went wrong",
          })),
        );

        break;
      }

      succeeded.push(...data.succeeded);
      failed.push(...data.failed);
    }

    setRunning(null);

    const { kind, title, description } = actionResultToast(action, {
      succeeded,
      failed,
    });

    toast[kind](title, description === undefined ? {} : { description });

    return { succeeded, failed };
  };

  return { running, run };
}
