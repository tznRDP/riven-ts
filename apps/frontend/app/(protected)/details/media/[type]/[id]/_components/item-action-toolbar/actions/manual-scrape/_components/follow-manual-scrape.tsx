import { Loader2 } from "lucide-react";
import { filter, take } from "rxjs";
import { toast } from "sonner";

import { ON_MANUAL_SCRAPE_PROGRESS } from "../_subscriptions/on-manual-scrape-progress.subscription.ts";

import type { OnManualScrapeProgressSubscription } from "../_subscriptions/on-manual-scrape-progress.subscription.typegen.ts";
import type { ApolloClient } from "@apollo/client";
import type { Subscription } from "rxjs";

/** How long the message says how it went, in milliseconds */
const SHORT_DURATION = 5000;

/** How long it does when there's a reason to read, in milliseconds */
const LONG_DURATION = 20_000;

/** The manual scrapes being followed, by the ID of the item each one is for */
const followed = new Map<string, Subscription>();

interface FollowManualScrapeOptions {
  /** The ID that starting the manual scrape returned */
  attemptId: string;
  mediaItemId: string;
  /** The item's title, for the message */
  title: string;
}

/** The item a message is about, with why it went as it did under it */
const withReason = (title: string, reason: string | null | undefined) => (
  <>
    {title}
    {reason && <span className="mt-1 block">{reason}</span>}
  </>
);

/** Turns the message about getting a release into one about how that went */
function showOutcome(
  progress:
    | OnManualScrapeProgressSubscription["manualScrapeProgress"]
    | undefined,
  toastId: string,
  title: string,
) {
  // What isn't given again is kept from the message it replaces
  const options = {
    id: toastId,
    icon: undefined,
    description: title,
    duration: LONG_DURATION,
  };

  switch (progress?.status) {
    case "SUCCEEDED": {
      toast.success("Finished", {
        ...options,
        duration: SHORT_DURATION,
      });

      break;
    }
    case "FAILED": {
      toast.error("Failed", {
        ...options,
        description: withReason(title, progress.failureReason),
      });

      break;
    }
    case "STOPPED": {
      toast.info("Stopped", {
        ...options,
        description: withReason(
          title,
          "Another release was selected for it, or it was reset or removed.",
        ),
      });

      break;
    }
    case "IN_PROGRESS":
    case undefined: {
      toast.info("Still getting release…", {
        ...options,
        description: withReason(
          title,
          "The live connection to Riven is down, so how it goes can't be shown here. Look at the page again in a minute.",
        ),
      });

      break;
    }
  }
}

/**
 * Says how getting a release goes in one message: that Riven is getting it,
 * then that it's in, or why it couldn't be used. It carries on when the reader
 * goes to another page. When another release is selected for the item, the
 * message is about that one from then on.
 */
export function followManualScrape(
  client: ApolloClient,
  { attemptId, mediaItemId, title }: FollowManualScrapeOptions,
) {
  const toastId = `manual-scrape-${mediaItemId}`;

  followed.get(mediaItemId)?.unsubscribe();

  // Sonner's own loading message can't be closed, and a release can take a
  // while when Riven is busy
  toast("Getting release…", {
    id: toastId,
    description: title,
    icon: <Loader2 className="size-4 animate-spin" />,
    duration: Number.POSITIVE_INFINITY,
  });

  followed.set(
    mediaItemId,
    client
      .subscribe({
        query: ON_MANUAL_SCRAPE_PROGRESS,
        variables: { attemptId },
        fetchPolicy: "no-cache",
      })
      .pipe(
        // Without data, the live connection is lost for good
        filter(
          ({ data }) => data?.manualScrapeProgress.status !== "IN_PROGRESS",
        ),
        take(1),
      )
      .subscribe(({ data }) => {
        followed.delete(mediaItemId);

        showOutcome(data?.manualScrapeProgress, toastId, title);
      }),
  );
}
