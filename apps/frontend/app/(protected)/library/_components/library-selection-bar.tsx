"use client";

import { RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmActionDialog } from "#app/(protected)/queues/[queueName]/_components/confirm-action-dialog/confirm-action-dialog.tsx";
import { catchThrownErrors } from "#app/(protected)/queues/[queueName]/_utilities/action-toasts.ts";
import { useCardSelection } from "#components/providers/card-selection-provider.tsx";
import { SelectionActionBar } from "#components/selection-action-bar/selection-action-bar.tsx";

import { getLibraryItemIds } from "../_actions/get-library-item-ids.action.ts";
import { useLibraryAction } from "../_hooks/use-library-action.ts";
import {
  progressLabel,
  removeConfirmCopy,
  resetConfirmCopy,
} from "../_utilities/library-action-copy.ts";

import type { LibrarySearchFormValues } from "../_schemas/library-search.form-schema.ts";
import type { LibraryAction } from "../_utilities/library-action-copy.ts";

const getEveryItemId = catchThrownErrors(getLibraryItemIds);

interface LibrarySelectionBarProps {
  /** What the items were found with, to select everything that matches it. */
  search: LibrarySearchFormValues;
  /** Called when some items have changed, so the list is out of date. */
  onItemsChange: () => void;
}

/**
 * Retries, resets or deletes the library items that are selected, while there
 * are any or they're being selected. Resetting and deleting take away files,
 * so those ask first.
 */
export function LibrarySelectionBar({
  search,
  onItemsChange,
}: LibrarySelectionBarProps) {
  const selection = useCardSelection();
  const { running, run } = useLibraryAction();
  const [isSelectingAll, setIsSelectingAll] = useState(false);
  // Keeps the items while its dialog closes, so the text in it stays the same
  const [confirmation, setConfirmation] = useState<{
    action: Exclude<LibraryAction, "retry">;
    ids: string[];
    isOpen: boolean;
  }>({ action: "reset", ids: [], isOpen: false });

  if (!selection) {
    throw new Error(
      "LibrarySelectionBar must be used within a CardSelectionProvider",
    );
  }

  const { selectedItems, isSelecting, selectItems, clearSelection } = selection;
  const progress = running && progressLabel(running);

  const runAction = async (action: LibraryAction, ids: string[]) => {
    const { succeeded } = await run(action, ids);

    setConfirmation((current) => ({ ...current, isOpen: false }));

    // With nothing done, the selection stays, to try again
    if (succeeded.length > 0) {
      clearSelection();
      onItemsChange();
    }
  };

  const selectAll = async () => {
    setIsSelectingAll(true);

    const { data: ids } = await getEveryItemId(search);

    setIsSelectingAll(false);

    if (ids) {
      selectItems(ids);
    } else {
      toast.error("Failed to select every item");
    }
  };

  const confirm = (action: Exclude<LibraryAction, "retry">) => {
    setConfirmation({ action, ids: [...selectedItems], isOpen: true });
  };

  const { length: count } = confirmation.ids;

  return (
    <>
      {isSelecting && (
        <SelectionActionBar
          count={selectedItems.size}
          actions={[
            {
              label: "Retry",
              icon: RotateCcw,
              handleClick: () => {
                void runAction("retry", [...selectedItems]);
              },
            },
            {
              label: "Reset",
              icon: RefreshCw,
              handleClick: () => {
                confirm("reset");
              },
            },
            {
              label: "Delete",
              icon: Trash2,
              variant: "destructive",
              handleClick: () => {
                confirm("remove");
              },
            },
          ]}
          {...(progress && { label: progress })}
          disabled={running !== null}
          onSelectAll={() => {
            void selectAll();
          }}
          isSelectingAll={isSelectingAll}
          onClear={clearSelection}
        />
      )}
      <ConfirmActionDialog
        open={confirmation.isOpen}
        onOpenChange={(isOpen) => {
          setConfirmation((current) => ({ ...current, isOpen }));
        }}
        copy={{
          ...(confirmation.action === "reset"
            ? resetConfirmCopy(count)
            : removeConfirmCopy(count)),
          ...(progress && { confirmLabel: progress }),
        }}
        pending={running !== null}
        onConfirm={() => {
          void runAction(confirmation.action, confirmation.ids);
        }}
      />
    </>
  );
}
