import { cn } from "cn";

import { fly } from "#components/_animations/fly.ts";

import type { PropsWithChildren } from "react";

interface SourceFileFrameProps {
  /**
   * `aside` for the More Details column beside the overview on a wide
   * screen, as movies have; `section` for under the overview otherwise.
   */
  variant: "aside" | "section";
}

/**
 * Where a season's or episode's source goes on its page: beside the overview
 * on a wide screen, under it otherwise. Pages render both and CSS shows one.
 */
export function SourceFileFrame({
  variant,
  children,
}: PropsWithChildren<SourceFileFrameProps>) {
  if (variant === "aside") {
    return (
      <div
        className="
          hidden
          details-wide:ml-6 details-wide:block details-wide:w-160
        "
      >
        <section
          className={cn(
            `
              border-l border-foreground/10 pl-8 text-sm delay-300
              animation-duration-400
            `,
            fly,
          )}
        >
          {/* Only for screen readers, as beside a movie's overview */}
          <h2 className="sr-only">More Details</h2>
          {children}
        </section>
      </div>
    );
  }

  return (
    <div
      className={cn(
        `
          max-w-4xl border-t border-foreground/10 pt-4 text-sm delay-300
          animation-duration-400
          details-wide:hidden
        `,
        fly,
      )}
    >
      {children}
    </div>
  );
}
