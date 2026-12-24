import { Checkbox } from "#components/_ui/checkbox.tsx";
import { Field, FieldGroup, FieldLabel } from "#components/_ui/field.tsx";

import type { CollectionMovie } from "./request-collection-action.tsx";

interface MovieSelectorProps {
  movies: CollectionMovie[];
  /** Movies already in the library, which are ticked and can't be changed. */
  requestedIds: ReadonlySet<string>;
  selectedIds: ReadonlySet<string>;
  onSelectedIdsChange: (selectedIds: ReadonlySet<string>) => void;
}

/** Picks which of a collection's movies to request. */
export function MovieSelector({
  movies,
  requestedIds,
  selectedIds,
  onSelectedIdsChange,
}: MovieSelectorProps) {
  const setSelected = (id: string, isSelected: boolean) => {
    const newSelectedIds = new Set(selectedIds);

    if (isSelected) {
      newSelectedIds.add(id);
    } else {
      newSelectedIds.delete(id);
    }

    onSelectedIdsChange(newSelectedIds);
  };

  return (
    <div className="my-4 flex max-h-60 w-full flex-col gap-0.5 overflow-y-auto">
      <div className="flex items-center justify-end">
        <button
          type="button"
          className="
            text-xs text-zinc-400 transition
            hover:text-zinc-200
          "
          onClick={() => {
            onSelectedIdsChange(
              new Set(
                selectedIds.size > 0
                  ? []
                  : movies
                      .map(({ id }) => id)
                      .filter((id) => !requestedIds.has(id)),
              ),
            );
          }}
        >
          {selectedIds.size > 0 ? "Deselect all" : "Select all"}
        </button>
      </div>
      {movies.map(({ id, title, year }) => {
        const isRequested = requestedIds.has(id);
        const fieldId = `request-movie-${id}`;

        return (
          <FieldGroup key={id}>
            <Field orientation="horizontal">
              <Checkbox
                id={fieldId}
                checked={isRequested || selectedIds.has(id)}
                disabled={isRequested}
                onCheckedChange={(checked) => {
                  setSelected(id, checked === true);
                }}
              />
              <FieldLabel htmlFor={fieldId}>
                <span>{title}</span>
              </FieldLabel>
              <span className="text-xs font-normal text-muted-foreground opacity-70">
                {isRequested ? "Requested" : year}
              </span>
            </Field>
          </FieldGroup>
        );
      })}
    </div>
  );
}
