import { cn } from "cn";

import { Button } from "#components/_ui/button.tsx";

import type { ComponentProps } from "react";

/** Outlined in the theme's colour, like Request on a details page. */
export function ViewDetailsButton({
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn(
        `
          border border-primary/50 bg-transparent px-4 text-primary
          hover:border-primary hover:bg-primary/10 hover:text-primary
        `,
        className,
      )}
      {...props}
    />
  );
}
