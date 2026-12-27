import { cva } from "class-variance-authority";

/** The look of a line in one of the sidebar's menus. */
export const menuRow = cva(
  `
    flex w-full items-center gap-3 rounded-xl px-4 py-2.5 transition-colors
    hover:bg-white/10
    md:gap-2.5 md:rounded-lg md:px-2.5 md:py-2
    [&_svg]:size-4
  `,
  {
    variants: {
      isCurrent: {
        true: "bg-white/10 text-primary",
        false: "[&_svg]:text-muted-foreground",
      },
    },
    defaultVariants: {
      isCurrent: false,
    },
  },
);
