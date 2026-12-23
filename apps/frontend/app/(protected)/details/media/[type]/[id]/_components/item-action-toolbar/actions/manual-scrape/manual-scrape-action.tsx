"use client";

import { useApolloClient, useQuery } from "@apollo/client/react";
import { List, Loader2, RefreshCw, Search } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRef, useState } from "react";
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
import { Skeleton } from "#components/_ui/skeleton.tsx";
import { ErrorDisplay } from "#components/error-display/error-display.tsx";

import { releaseName } from "../../../source-file/release-tags.ts";
import { addForManualScrape } from "./_actions/add-for-manual-scrape.action.ts";
import { addMagnetRelease } from "./_actions/add-magnet-release.action.ts";
import { rescrapeReleases } from "./_actions/rescrape-releases.action.ts";
import { startManualScrapeFromMagnet } from "./_actions/start-manual-scrape-from-magnet.action.ts";
import { startManualScrape } from "./_actions/start-manual-scrape.action.ts";
import { unblacklistRelease } from "./_actions/unblacklist-release.action.ts";
import { followManualScrape } from "./_components/follow-manual-scrape.tsx";
import { MagnetForm } from "./_components/magnet-form.tsx";
import { ManualScrapeFilesStep } from "./_components/manual-scrape-files-step.tsx";
import { ManualScrapeReleases } from "./_components/manual-scrape-releases.tsx";
import { GET_MANUAL_SCRAPE_RELEASES } from "./_queries/get-manual-scrape-releases.query.ts";

import type { AddForManualScrapeInput } from "./_actions/add-for-manual-scrape.action.ts";
import type { MappedFile } from "./_components/file-mapping.ts";
import type { GetManualScrapeReleasesQuery } from "./_queries/get-manual-scrape-releases.query.typegen";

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
  /**
   * What the item is. A show's, a season's or an episode's release has its
   * files checked in a Files step before it's downloaded.
   */
  mediaType: "movie" | "show" | "season" | "episode";
}

/** A release whose files are shown, to map them to episodes before it's downloaded */
interface FilesStep {
  infoHash: string;
  name: string;
}

/** Clears the error of each action that failed, as the input it failed on changed */
function resetIfErrored(
  ...actions: { hasErrored: boolean; reset: () => void }[]
) {
  for (const action of actions) {
    if (action.hasErrored) {
      action.reset();
    }
  }
}

/** A release's name, for the Files step's heading */
function findReleaseName(
  releases: GetManualScrapeReleasesQuery["manualScrapeReleases"],
  infoHash: string,
) {
  const release = releases.find(({ stream }) => stream.infoHash === infoHash);

  return releaseName(release?.parsedData) ?? infoHash;
}

/** The name a magnet link gives its release, if it gives one */
function magnetName(magnet: string) {
  const [, query = ""] = magnet.split("?");

  return new URLSearchParams(query).get("dn");
}

/** What fits a show or a season, for a scrape that found nothing that does */
const wholeItemNames = {
  season: "the whole season. An episode's Manual Scrape finds its own",
  show: "the whole show or a season. A season's or an episode's Manual Scrape finds their own",
};

/** What a scrape found, for its message. */
function describeScrape(
  {
    foundCount,
    fittingCount,
    newCount,
  }: { foundCount: number; fittingCount: number; newCount: number },
  isFirstScrape: boolean,
  mediaType: "movie" | "show" | "season" | "episode",
) {
  if (fittingCount === 0 && foundCount > 0) {
    const found = `The scrapers found ${foundCount.toLocaleString("en-GB")} release${foundCount === 1 ? "" : "s"}`;

    return mediaType === "season" || mediaType === "show"
      ? `${found}, but none of ${wholeItemNames[mediaType]}.`
      : `${found}, but none matched.`;
  }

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
 * first wanted, so Riven doesn't look for it on its own, and Scrape asks the
 * scrapers for its releases in the same click.
 */
export function ManualScrapeAction({
  mediaItemId,
  addToLibrary,
  title,
  mediaType,
}: ManualScrapeActionProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Nothing is asked of Riven, or the downloader, until the releases are wanted
  const [isListShown, setIsListShown] = useState(false);
  const [magnet, setMagnet] = useState("");
  // The item added to the library from here, until the page has caught up
  const [addedItemId, setAddedItemId] = useState<string>();
  const [filesStep, setFilesStep] = useState<FilesStep>();
  // Whether the scrape under way is the item's first, for its message
  const isFirstScrape = useRef(false);
  const client = useApolloClient();

  const itemId = mediaItemId ?? addedItemId;
  const mapsFiles = mediaType !== "movie";

  const releases = useQuery(GET_MANUAL_SCRAPE_RELEASES, {
    variables: { mediaItemId: itemId ?? "" },
    skip: !isOpen || !isListShown || itemId === undefined,
    fetchPolicy: "network-only",
  });

  const onStarted = ({
    data: { attemptId },
    input: { mediaItemId: startedItemId },
  }: {
    data: { attemptId: string };
    input: { mediaItemId: string };
  }) => {
    setIsOpen(false);
    setIsListShown(false);
    setFilesStep(undefined);
    setMagnet("");

    followManualScrape(client, {
      attemptId,
      mediaItemId: startedItemId,
      title,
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
    async onSuccess({ data }) {
      const isFirst = isFirstScrape.current;

      toast.success(isFirst ? "Scrape finished" : "Re-scrape finished", {
        description: describeScrape(data, isFirst, mediaType),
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

  // A show's, a season's or an episode's magnet link is added first, so its
  // files can be checked before it's downloaded
  const magnetForFiles = useAction(addMagnetRelease, {
    onSuccess({ data: { infoHash }, input }) {
      setFilesStep({ infoHash, name: magnetName(input.magnet) ?? infoHash });
    },
    onError({ error }) {
      if (!error.validationErrors) {
        toast.error("Couldn't use the magnet link");
      }
    },
  });

  // A show's, a season's or an episode's files are checked first
  const submitMagnet = mapsFiles ? magnetForFiles.execute : fromMagnet.execute;

  /** Downloads a release, with its files mapped by hand if they were */
  const startRelease = (infoHash: string, mappedFiles?: MappedFile[]) => {
    if (itemId !== undefined) {
      pick.execute({
        mediaItemId: itemId,
        infoHash,
        ...(mappedFiles && { files: mappedFiles }),
      });
    }
  };

  /** Asks the scrapers for the item's releases */
  const scrape = (id: string, isFirst: boolean) => {
    isFirstScrape.current = isFirst;

    rescrape.execute({ mediaItemId: id });
  };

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
    fromMagnet.isExecuting ||
    magnetForFiles.isExecuting;
  const magnetError =
    // `_errors` is next-safe-action's key for a field's messages
    // oxlint-disable-next-line no-underscore-dangle
    fromMagnet.result.validationErrors?.magnet?._errors?.[0] ??
    // oxlint-disable-next-line no-underscore-dangle
    magnetForFiles.result.validationErrors?.magnet?._errors?.[0];

  // An item that isn't in the library has no releases yet: one click adds
  // it and asks the scrapers for them
  const isNotInLibrary = itemId === undefined;

  /** Shows the item's releases, adding and scraping it first if it isn't in the library */
  const showReleases = async () => {
    const id = await getItemId();

    if (id === undefined) {
      return;
    }

    setIsListShown(true);

    if (isNotInLibrary) {
      scrape(id, true);
    }
  };

  let content = (
    <Button
      type="button"
      variant="secondary"
      className="justify-self-start"
      disabled={isBusy}
      onClick={() => {
        void showReleases();
      }}
    >
      {isNotInLibrary ? (
        <>
          <RefreshCw />
          Scrape
        </>
      ) : (
        <>
          <List />
          Show releases
        </>
      )}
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
    const releaseList = releases.data.manualScrapeReleases;

    content = (
      <ManualScrapeReleases
        releases={releaseList}
        pickingInfoHash={pick.isExecuting ? pick.input.infoHash : undefined}
        unblacklistingInfoHash={
          unblacklist.isExecuting ? unblacklist.input.infoHash : undefined
        }
        isBusy={isBusy}
        isRescraping={rescrape.isExecuting}
        onPick={(infoHash) => {
          if (mapsFiles) {
            setFilesStep({
              infoHash,
              name: findReleaseName(releaseList, infoHash),
            });
          } else {
            startRelease(infoHash);
          }
        }}
        onUnblacklist={(infoHash) => {
          unblacklist.execute({ infoHash });
        }}
        onRescrape={() => {
          scrape(itemId, releaseList.length === 0);
        }}
      />
    );
  }

  if (filesStep && itemId !== undefined) {
    content = (
      <ManualScrapeFilesStep
        key={filesStep.infoHash}
        mediaItemId={itemId}
        infoHash={filesStep.infoHash}
        releaseName={filesStep.name}
        title={title}
        isStarting={pick.isExecuting}
        onAccept={(mappedFiles) => {
          startRelease(filesStep.infoHash, mappedFiles);
        }}
        onSelectAnyway={() => {
          startRelease(filesStep.infoHash);
        }}
        onCancel={() => {
          setFilesStep(undefined);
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
          setFilesStep(undefined);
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
              ? `Paste a magnet link, or scrape for releases and select one. "${title}" isn't in your library yet: doing either adds it, paused, so Riven won't look for it on its own.`
              : "Paste a magnet link, or show the releases Riven has found and select one. It replaces the files the item has, and stops whatever Riven is doing for it."}
          </DialogDescription>
        </DialogHeader>
        {/* The Files step takes the whole window */}
        {!filesStep && (
          <MagnetForm
            magnet={magnet}
            error={magnetError}
            isDisabled={isBusy}
            isSubmitting={fromMagnet.isExecuting || magnetForFiles.isExecuting}
            onMagnetChange={(value) => {
              setMagnet(value);
              resetIfErrored(fromMagnet, magnetForFiles);
            }}
            onSubmit={() => {
              void getItemId().then((id) => {
                if (id !== undefined) {
                  submitMagnet({ mediaItemId: id, magnet });
                }
              });
            }}
          />
        )}
        {content}
      </DialogContent>
    </Dialog>
  );
}
