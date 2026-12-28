import { createContext, startTransition, use, useMemo, useState } from "react";

import type { PropsWithChildren } from "react";

interface CardSelectionContextValue {
  selectedItems: ReadonlySet<string>;
  /**
   * Whether cards are being selected, so a click anywhere on one selects it
   * rather than opening it. That's from `startSelecting` or the first one that
   * is ticked, until the selection is cleared.
   */
  isSelecting: boolean;
  startSelecting: () => void;
  toggleItemSelection: (id: string) => void;
  /** Selects these items, and no others. */
  selectItems: (ids: string[]) => void;
  /** Unselects everything, and ends the selecting. */
  clearSelection: () => void;
}

const CardSelectionContext = createContext<
  CardSelectionContextValue | undefined
>(undefined);

interface CardSelectionProviderProps {
  /**
   * Names the list that's selected from, when it can change. A selection only
   * holds for the list it was made in.
   */
  scope?: string | number | object;
}

const noItems: ReadonlySet<string> = new Set();

/** Holds which of the cards inside are selected. */
export function CardSelectionProvider({
  children,
  scope,
}: PropsWithChildren<CardSelectionProviderProps>) {
  const [hasStarted, setHasStarted] = useState(false);
  const [selection, setSelection] = useState({ scope, ids: noItems });
  const selectedItems = selection.scope === scope ? selection.ids : noItems;

  const value = useMemo<CardSelectionContextValue>(
    () => ({
      selectedItems,
      isSelecting: hasStarted || selectedItems.size > 0,
      startSelecting() {
        startTransition(() => {
          setHasStarted(true);
        });
      },
      toggleItemSelection(id) {
        startTransition(() => {
          setSelection((prev) => {
            const ids = new Set(prev.scope === scope ? prev.ids : noItems);

            if (!ids.delete(id)) {
              ids.add(id);
            }

            return { scope, ids };
          });
        });
      },
      selectItems(ids) {
        setSelection({ scope, ids: new Set(ids) });
      },
      clearSelection() {
        startTransition(() => {
          setHasStarted(false);
          setSelection({ scope, ids: noItems });
        });
      },
    }),
    [selectedItems, hasStarted, scope],
  );

  return <CardSelectionContext value={value}>{children}</CardSelectionContext>;
}

/** The selection of the `CardSelectionProvider` above, if there is one. */
export function useCardSelection() {
  return use(CardSelectionContext);
}
