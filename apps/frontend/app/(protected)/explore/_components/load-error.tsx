"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Button } from "#components/_ui/button.tsx";

/** Says what couldn't be loaded, with a button to try the page again. */
export function LoadError({ message }: { message: string }) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();

  return (
    <div
      className="
        flex w-full flex-col items-center justify-center gap-4 rounded-2xl
        bg-muted p-8
      "
    >
      <p>{message}</p>
      <Button
        type="button"
        disabled={isRetrying}
        onClick={() => {
          startRetry(() => {
            router.refresh();
          });
        }}
      >
        Retry
      </Button>
    </div>
  );
}
