import { cn } from "cn";
import { X, LoaderCircle } from "lucide-react";
import { startTransition, ViewTransition } from "react";

import { Button } from "#components/_ui/button.tsx";

import type { ComponentType, SVGProps } from "react";

export interface SelectionAction {
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  handleClick: () => void;
  variant?: "default" | "destructive";
}

export interface SelectionActionBarProps {
  count: number;
  actions: [SelectionAction, ...SelectionAction[]];
  /** What it says beside the count */
  label?: string;
  disabled?: boolean;
  /** Left out, there's no Select All */
  onSelectAll?: () => void;
  isSelectingAll?: boolean;
  onClear: () => void;
}

/**
 * Floating bar showing how many items are selected, with bulk actions and a
 * clear button. On a phone, the actions go under the count.
 */
export function SelectionActionBar({
  actions,
  count,
  label = "Selected",
  onSelectAll,
  isSelectingAll = false,
  onClear,
  disabled = false,
}: SelectionActionBarProps) {
  return (
    <ViewTransition enter="slide-in" exit="slide-out" default="none">
      <div
        className="
          fixed bottom-8 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)]
          -translate-x-1/2 flex-col gap-2 rounded-3xl border border-white/10
          bg-zinc-900/80 p-2 shadow-2xl backdrop-blur-xl
          max-md:bottom-(--phone-bar-height)
          sm:flex-row sm:items-center sm:pl-4
        "
      >
        <div
          className={cn(
            `
              flex items-center gap-3 px-2 pt-1
              sm:p-0
            `,
            // Select All brings its own space
            !onSelectAll && "sm:mr-4",
          )}
        >
          <div
            className="
              flex h-8 min-w-8 items-center justify-center rounded-xl
              bg-primary/20 px-2 text-sm font-bold text-primary
            "
          >
            {count.toLocaleString()}
          </div>
          <span className="text-sm font-medium text-zinc-300">{label}</span>
          {onSelectAll && (
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled || isSelectingAll}
              onClick={onSelectAll}
              className="
                ml-auto h-9 rounded-xl px-3 text-muted-foreground
                hover:bg-white/10
              "
              type="button"
            >
              {isSelectingAll && (
                <LoaderCircle className="size-3.5 animate-spin" />
              )}
              Select All
            </Button>
          )}
        </div>
        <div
          className="
            mx-1 hidden h-8 w-px bg-white/10
            sm:block
          "
        />
        <div className="flex items-center gap-1">
          {actions.map((action) => (
            <Button
              key={action.label}
              variant="ghost"
              size="sm"
              disabled={disabled || count === 0}
              onClick={action.handleClick}
              className={cn(
                "h-9 gap-2 rounded-xl px-3 transition-all",
                action.variant === "destructive"
                  ? "hover:bg-red-500/20 hover:text-red-400"
                  : "hover:bg-white/10",
              )}
              type="button"
            >
              {disabled ? (
                <LoaderCircle className="size-3.5 animate-spin" />
              ) : (
                <action.icon className="size-3.5" />
              )}
              {action.label}
            </Button>
          ))}
          <div className="mx-1 h-8 w-px bg-white/10" />
          <Button
            variant="ghost"
            size="icon"
            className="
              ml-auto size-9 rounded-xl
              hover:bg-white/10
              sm:ml-0
            "
            onClick={() => {
              startTransition(() => {
                onClear();
              });
            }}
            type="button"
            aria-label="Clear selection"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </ViewTransition>
  );
}
