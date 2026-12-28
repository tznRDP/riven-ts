import { cn } from "cn";
import { useRef } from "react";

import { PopoverContent } from "#components/_ui/popover.tsx";

import type { ComponentProps } from "react";

/** What opens from one of the sidebar's menu buttons. */
export function MenuContent({
  className,
  ...props
}: ComponentProps<typeof PopoverContent>) {
  const contentRef = useRef<HTMLDivElement>(null);

  return (
    <PopoverContent
      ref={contentRef}
      // The first button in it would get the focus, which can be the one to log
      // out with. From the menu itself, Tab leads to whatever comes first
      onOpenAutoFocus={(event) => {
        event.preventDefault();

        contentRef.current?.focus();
      }}
      className={cn(
        `
          max-h-(--radix-popover-content-available-height) overflow-y-auto
          rounded-2xl border border-white/10 bg-zinc-950/95 shadow-2xl ring-0
          shadow-black/50 backdrop-blur-2xl
        `,
        className,
      )}
      {...props}
    />
  );
}
