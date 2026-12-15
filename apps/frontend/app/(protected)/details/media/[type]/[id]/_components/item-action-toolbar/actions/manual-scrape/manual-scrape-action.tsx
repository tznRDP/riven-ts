"use client";

import { useQuery } from "@apollo/client/react";
import { List, Loader2, Search } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Button } from "#components/_ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#components/_ui/dialog.tsx";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "#components/_ui/input-group.tsx";
import { Skeleton } from "#components/_ui/skeleton.tsx";
import { ErrorDisplay } from "#components/error-display/error-display.tsx";

import { rescrapeReleases } from "./_actions/rescrape-releases.action.ts";
import { startManualScrapeFromMagnet } from "./_actions/start-manual-scrape-from-magnet.action.ts";
import { startManualScrape } from "./_actions/start-manual-scrape.action.ts";
import { unblacklistRelease } from "./_actions/unblacklist-release.action.ts";
import { ManualScrapeReleases } from "./_components/manual-scrape-releases.tsx";
import { GET_MANUAL_SCRAPE_RELEASES } from "./_queries/get-manual-scrape-releases.query.ts";

export interface ManualScrapeActionProps {
  /** The ID of the media item to scrape by hand. */
  mediaItemId: string;
  /** The item's title, for the dialog's heading and messages. */
  title: string;
}

/**
 * Scrapes an item by hand: takes a magnet link of the reader's own, or shows
 * the releases Riven has for the item, once asked, to select one from.
 */
export function ManualScrapeAction({
  mediaItemId,
  title,
}: ManualScrapeActionProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Nothing is asked of Riven, or the downloader, until the releases are wanted
  const [isListShown, setIsListShown] = useState(false);
  const [magnet, setMagnet] = useState("");
  const magnetErrorId = useId();

  const releases = useQuery(GET_MANUAL_SCRAPE_RELEASES, {
    variables: { mediaItemId },
    skip: !isOpen || !isListShown,
    fetchPolicy: "network-only",
  });

  const onStarted = () => {
    setIsOpen(false);
    setIsListShown(false);
    setMagnet("");

    toast.success("Manual scrape started", {
      description: `Riven is getting the release you selected for "${title}".`,
    });
  };

  const pick = useAction(startManualScrape, {
    onSuccess: onStarted,
    onError() {
      toast.error("Couldn't start the manual scrape");
    },
  });

  const unblacklist = useAction(unblacklistRelease, {
    async onSuccess() {
      toast.success("Taken off the blacklist");

      await releases.refetch();
    },
    onError() {
      toast.error("Couldn't take the release off the blacklist");
    },
  });

  const rescrape = useAction(rescrapeReleases, {
    async onSuccess({ data: { newCount } }) {
      let description = `Found ${newCount.toLocaleString("en-GB")} new releases.`;

      if (newCount === 0) {
        description = "The scrapers found nothing new.";
      } else if (newCount === 1) {
        description = "Found 1 new release.";
      }

      toast.success("Re-scrape finished", { description });

      await releases.refetch();
    },
    onError() {
      toast.error("Couldn't re-scrape the releases");
    },
  });

  const fromMagnet = useAction(startManualScrapeFromMagnet, {
    onSuccess: onStarted,
    onError({ error }) {
      // Riven's reason for refusing the link shows below it instead
      if (!error.validationErrors) {
        toast.error("Couldn't use the magnet link");
      }
    },
  });

  const isBusy =
    pick.isExecuting || unblacklist.isExecuting || fromMagnet.isExecuting;
  // `_errors` is next-safe-action's key for a field's messages
  // oxlint-disable-next-line no-underscore-dangle
  const magnetError = fromMagnet.result.validationErrors?.magnet?._errors?.[0];

  let content = (
    <Button
      type="button"
      variant="secondary"
      className="justify-self-start"
      onClick={() => {
        setIsListShown(true);
      }}
    >
      <List />
      Show releases
    </Button>
  );

  if (isListShown) {
    content = (
      <output aria-label="Loading the releases" className="flex flex-col gap-2">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-24 w-full" />
        ))}
      </output>
    );
  }

  if (isListShown && releases.error) {
    content = (
      <ErrorDisplay
        title="Couldn't load the releases"
        errorMessage={releases.error.message}
        retryAction={() => {
          void releases.refetch();
        }}
      />
    );
  } else if (isListShown && releases.data) {
    content = (
      <ManualScrapeReleases
        releases={releases.data.manualScrapeReleases}
        pickingInfoHash={pick.isExecuting ? pick.input.infoHash : undefined}
        unblacklistingInfoHash={
          unblacklist.isExecuting ? unblacklist.input.infoHash : undefined
        }
        isBusy={isBusy}
        isRescraping={rescrape.isExecuting}
        onPick={(infoHash) => {
          pick.execute({ mediaItemId, infoHash });
        }}
        onUnblacklist={(infoHash) => {
          unblacklist.execute({ infoHash });
        }}
        onRescrape={() => {
          rescrape.execute({ mediaItemId });
        }}
      />
    );
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);

        // Opening it again starts without the list, so it isn't asked for again
        if (!open) {
          setIsListShown(false);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Search />
          Manual Scrape
        </Button>
      </DialogTrigger>
      <DialogContent
        className="
          border border-white/10 bg-zinc-950/95 backdrop-blur-2xl
          sm:max-w-3xl
        "
      >
        <DialogHeader>
          <DialogTitle>Manual scrape for &quot;{title}&quot;</DialogTitle>
          <DialogDescription>
            Paste a magnet link, or show the releases Riven has found and select
            one. It replaces the files the item has, and stops whatever Riven is
            doing for it.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            fromMagnet.execute({ mediaItemId, magnet });
          }}
        >
          <InputGroup>
            <InputGroupInput
              aria-label="Magnet link"
              aria-invalid={magnetError !== undefined}
              aria-describedby={magnetError ? magnetErrorId : undefined}
              placeholder="magnet:?xt=urn:btih:… or an info hash"
              value={magnet}
              onChange={(event) => {
                setMagnet(event.target.value);

                if (fromMagnet.hasErrored) {
                  fromMagnet.reset();
                }
              }}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="submit"
                variant="secondary"
                aria-label="Select the magnet link"
                disabled={isBusy || magnet.trim().length === 0}
              >
                {fromMagnet.isExecuting && <Loader2 className="animate-spin" />}
                Select
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {magnetError && (
            <p id={magnetErrorId} className="text-xs text-destructive">
              {magnetError}
            </p>
          )}
        </form>
        {content}
      </DialogContent>
    </Dialog>
  );
}
