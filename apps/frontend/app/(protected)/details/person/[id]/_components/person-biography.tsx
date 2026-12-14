"use client";

import { cn } from "cn";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "#components/_ui/button.tsx";

interface PersonBiographyProps {
  biography: string;
  className?: string;
}

/**
 * A person's biography, cut to its first lines with a button to read the
 * rest when it runs longer.
 */
export function PersonBiography({
  biography,
  className,
}: PersonBiographyProps) {
  const id = useId();
  const textRef = useRef<HTMLParagraphElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  // Whether the cut-short text runs past its lines, so there's more to read
  const [isCut, setIsCut] = useState(false);

  useEffect(() => {
    const text = textRef.current;

    if (!text) {
      return;
    }

    const observer = new ResizeObserver(() => {
      setIsCut(text.scrollHeight > text.clientHeight);
    });

    observer.observe(text);

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div className={cn("flex max-w-4xl flex-col items-start gap-1", className)}>
      <p
        ref={textRef}
        id={id}
        className={cn(
          "text-base/relaxed whitespace-pre-line text-muted-foreground",
          !isExpanded && "line-clamp-6",
        )}
      >
        {biography}
      </p>
      {(isCut || isExpanded) && (
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          aria-controls={id}
          aria-expanded={isExpanded}
          onClick={() => {
            setIsExpanded((wasExpanded) => !wasExpanded);
          }}
        >
          {isExpanded ? "Show less" : "Read more"}
        </Button>
      )}
    </div>
  );
}
