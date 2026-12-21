"use client";

import { Loader2 } from "lucide-react";
import { useId } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "#components/_ui/input-group.tsx";

export interface MagnetFormProps {
  /** The magnet link, or info hash, typed so far. */
  magnet: string;
  /** Riven's reason for refusing the link, shown below it. */
  error: string | undefined;
  /** Whether something else is being done, so the link can't be used yet. */
  isDisabled: boolean;
  /** Whether the link is being used. */
  isSubmitting: boolean;
  onMagnetChange: (magnet: string) => void;
  /** Uses the link. */
  onSubmit: () => void;
}

/** Manual Scrape's field for a magnet link of the reader's own. */
export function MagnetForm({
  magnet,
  error,
  isDisabled,
  isSubmitting,
  onMagnetChange,
  onSubmit,
}: MagnetFormProps) {
  const errorId = useId();

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <InputGroup>
        <InputGroupInput
          aria-label="Magnet link"
          aria-invalid={error !== undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder="magnet:?xt=urn:btih:… or an info hash"
          value={magnet}
          onChange={(event) => {
            onMagnetChange(event.target.value);
          }}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="submit"
            variant="secondary"
            disabled={isDisabled || magnet.trim().length === 0}
          >
            {isSubmitting && <Loader2 className="animate-spin" />}
            Use magnet
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
