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

import { addForManualScrape } from "./_actions/add-for-manual-scrape.action.ts";
import { rescrapeReleases } from "./_actions/rescrape-releases.action.ts";
import { startManualScrapeFromMagnet } from "./_actions/start-manual-scrape-from-magnet.action.ts";
import { startManualScrape } from "./_actions/start-manual-scrape.action.ts";
import { unblacklistRelease } from "./_actions/unblacklist-release.action.ts";
import { ManualScrapeReleases } from "./_components/manual-scrape-releases.tsx";
import { GET_MANUAL_SCRAPE_RELEASES } from "./_queries/get-manual-scrape-releases.query.ts";

import type { AddForManualScrapeInput } from "./_actions/add-for-manual-scrape.action.ts";

export interface ManualScrapeActionProps {
  /** The ID of the media item to scrape by hand, once it's in the library. */
  mediaItemId?: string | undefined;
  /**
   * For an item that isn't in the library yet: what to add, paused, the
   * first time its releases or a magnet link are wanted.
   */
  addToLibrary?: AddForManualScrapeInput | undefined;
  /** The item's title, for the dialog's heading and messages. */
  title: string;
}

/** What a scrape found, for its message. */
function describeScrape(newCount: number, isFirstScrape: boolean) {
  if (newCount === 0) {
    return isFirstScrape
      ? "The scrapers found nothing."
      : "The scrapers found nothing new.";
  }

  const label = isFirstScrape ? "release" : "new release";

  return newCount === 1
    ? `Found 1 ${label}.`
    : `Found ${newCount.toLocaleString("en-GB")} ${label}s.`;
}

/**
 * Scrapes an item by hand: takes a magnet link of the reader's own, or shows
 * the releases Riven has for the item, once asked, to select one from. An
 * item that isn't in the library is added, paused, when one of those is
 * first wanted, so Riven doesn't look for it on its own.
 */
export function ManualScrapeAction({
  mediaItemId,
  addToLibrary,
  title,
}: ManualScrapeActionProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Nothing is asked of Riven, or the downloader, until the releases are wanted
  const [isListShown, setIsListShown] = useState(false);
  const [magnet, setMagnet] = useState("");
  // The item added to the library from here, until the page has caught up
  const [addedItemId, setAddedItemId] = useState<string>();
  const magnetErrorId = useId();

  const itemId = mediaItemId ?? addedItemId;

  const releases = useQuery(GET_MANUAL_SCRAPE_RELEASES, {
    variables: { mediaItemId: itemId ?? "" },
    skip: !isOpen || !isListShown || itemId === undefined,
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

  const add = useAction(addForManualScrape, {
    onSuccess({ data: { mediaItemId: addedId } }) {
      setAddedItemId(addedId);
    },
    onError({ error }) {
      toast.error(`Couldn't add "${title}" to your library`, {
        // `_errors` is next-safe-action's key for the messages of the whole input
        // oxlint-disable-next-line no-underscore-dangle
        description: error.validationErrors?._errors?.[0],
      });
    },
  });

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
      const isFirstScrape = releases.data?.manualScrapeReleases.length === 0;

      toast.success(isFirstScrape ? "Scrape finished" : "Re-scrape finished", {
        description: describeScrape(newCount, isFirstScrape),
      });

      await releases.refetch();
    },
    onError() {
      toast.error("Couldn't scrape the releases");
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

  /** The item's ID, adding the item to the library first if it isn't there. */
  const getItemId = async () => {
    if (itemId !== undefined) {
      return itemId;
    }

    if (!addToLibrary) {
      return undefined;
    }

    const result = await add.executeAsync(addToLibrary);

    return result.data?.mediaItemId;
  };

  const isBusy =
    add.isExecuting ||
    pick.isExecuting ||
    unblacklist.isExecuting ||
    fromMagnet.isExecuting;
  // `_errors` is next-safe-action's key for a field's messages
  // oxlint-disable-next-line no-underscore-dangle
  const magnetError = fromMagnet.result.validationErrors?.magnet?._errors?.[0];

  let content = (
    <Button
      type="button"
      variant="secondary"
      className="justify-self-start"
      disabled={isBusy}
      onClick={() => {
        void getItemId().then((id) => {
          if (id !== undefined) {
            setIsListShown(true);
          }
        });
      }}
    >
      <List />
      Show releases
    </Button>
  );

  if (add.isExecuting) {
    content = (
      <output className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Adding &quot;{title}&quot; to your library, paused…
      </output>
    );
  } else if (isListShown) {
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
  } else if (isListShown && releases.data && itemId !== undefined) {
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
          pick.execute({ mediaItemId: itemId, infoHash });
        }}
        onUnblacklist={(infoHash) => {
          unblacklist.execute({ infoHash });
        }}
        onRescrape={() => {
          rescrape.execute({ mediaItemId: itemId });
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
            {itemId === undefined
              ? `Paste a magnet link, or show the releases the scrapers find and select one. "${title}" isn't in your library yet: doing either adds it, paused, so Riven won't look for it on its own.`
              : "Paste a magnet link, or show the releases Riven has found and select one. It replaces the files the item has, and stops whatever Riven is doing for it."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();

            void getItemId().then((id) => {
              if (id !== undefined) {
                fromMagnet.execute({ mediaItemId: id, magnet });
              }
            });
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
                disabled={isBusy || magnet.trim().length === 0}
              >
                {fromMagnet.isExecuting && <Loader2 className="animate-spin" />}
                Use magnet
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
