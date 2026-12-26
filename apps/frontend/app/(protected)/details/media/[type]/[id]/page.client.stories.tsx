import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { HttpResponse } from "msw/http";
import { startTransition, useEffect, useState } from "react";
import { expect, screen, spyOn, waitFor, within } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { GET_MEDIA_ITEM_ACTIONS } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/_queries/get-media-item-actions.query.ts";
import { DELETE_ITEM_REQUEST } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/delete-item/_mutations/delete-item-request.mutation.ts";
import { PAUSE_ITEM } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/pause-item/_mutations/pause-item.mutation.ts";
import { REQUEST_ITEM } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/request-item/_mutations/request-item.mutation.ts";
import { RESET_ITEM } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/reset-item/_mutations/reset-item.mutation.ts";
import { RESUME_ITEM } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/resume-item/_mutations/resume-item.mutation.ts";
import { RETRY_ITEM } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/retry-item/_mutations/retry-item.mutation.ts";
import { GET_MEDIA_ITEM } from "#app/(protected)/details/media/[type]/[id]/_queries/get-media-item.query.ts";
import {
  foreignMovie,
  movieCast,
  movieRecommendations,
  movieSource,
  movieSimilarItems,
  showCast,
  showPack,
  unrequestedMovie,
  unrequestedShow,
} from "#app/(protected)/details/media/[type]/[id]/media-details.fixtures.ts";
import { MediaDetailsPage } from "#app/(protected)/details/media/[type]/[id]/page.client.tsx";
import { api } from "#mocks/graphql.ts";
import { createHasPermissionHandler } from "#mocks/handlers/has-permission.handler.ts";
import {
  mockItemCast,
  mockItemRecommendations,
  mockItemRequestChanges,
  mockItemSeasonStates,
  mockItemSeasons,
  mockMediaItemQuery,
  mockMutationWithIdEqualityCheck,
  mockRequestedMovie,
  mockRequestedShow,
  mockSimilarItems,
} from "#mocks/handlers/media-details.handler.ts";
import { createMediaItemStatesHandler } from "#mocks/handlers/media-item-states.handler.ts";
import { createPackSourceHandler } from "#mocks/handlers/pack-source.handler.ts";
import { mockSeason } from "#mocks/handlers/season.handler.ts";

import { BLACKLIST_ACTIVE_STREAM } from "./_components/item-action-toolbar/actions/blacklist-active-stream/_mutations/blacklist-active-stream.mutation";
import {
  createSeasonInLibrary,
  season as firstSeason,
} from "./_components/item-seasons/season.fixtures.ts";

import type { query, resetClient } from "#lib/graphql/__mocks__/client.ts";
import type { MediaDetailsData } from "#mocks/handlers/media-details.handler.ts";
import type { StoryContext } from "@storybook/nextjs-vite";

//#region Helpers
/**
 * Renders the page, emulating `router.refresh()` by re-fetching the item like the route does.
 *
 * Storybook can't re-render server components on a server, so the page is re-rendered in a transition instead,
 * with a fresh GraphQL client as `registerApolloClient` creates one per request. Like a real refresh, this keeps
 * the existing DOM (so mount animations don't replay) whilst the async components re-run.
 */
function RefreshablePage({ data: initialData }: { data: MediaDetailsData }) {
  const [data, setData] = useState(initialData);

  useEffect(() => {
    const { refresh } = getRouter();

    const refetch = async () => {
      // The mock is served in place of the real module, so it must be imported via the real path to share its instance
      const mockGraphqlClient =
        (await import("#lib/graphql/client.ts")) as unknown as {
          query: typeof query;
          resetClient: typeof resetClient;
        };

      mockGraphqlClient.resetClient();

      const { data: refreshed } = await mockGraphqlClient.query({
        query: GET_MEDIA_ITEM,
        variables: { id: initialData.id, type: initialData.type },
      });

      if (refreshed) {
        startTransition(() => {
          setData(refreshed.tmdbItem);
        });
      }
    };

    refresh.mockImplementation(() => {
      void refetch();
    });

    return () => {
      refresh.mockReset();
    };
  }, [initialData]);

  return <MediaDetailsPage data={data} />;
}

/**
 * Opens an item action's dialog, then confirms it.
 */
const requestItemSeasons = async (
  {
    canvas,
    canvasElement,
    userEvent,
  }: Pick<StoryContext, "canvas" | "canvasElement" | "userEvent">,
  seasons: Set<number>,
) => {
  await userEvent.click(
    await canvas.findByRole("button", { name: /request/iu }),
  );

  const dialog = within(canvasElement.ownerDocument.body).getByRole(
    "alertdialog",
  );

  for (const season of seasons) {
    await userEvent.click(
      within(dialog).getByRole("checkbox", {
        name: new RegExp(`Season ${season.toString()}`, "iu"),
      }),
    );
  }

  await userEvent.click(
    within(dialog).getByRole("button", { name: /request selected/iu }),
  );
};

/**
 * Opens an item action's dialog, then confirms it.
 */
const confirmItemAction = async (
  {
    canvas,
    canvasElement,
    userEvent,
  }: Pick<StoryContext, "canvas" | "canvasElement" | "userEvent">,
  name: RegExp,
) => {
  await userEvent.click(await canvas.findByRole("button", { name }));

  const dialog = within(canvasElement.ownerDocument.body).getByRole(
    "alertdialog",
  );

  await userEvent.click(within(dialog).getByRole("button", { name }));
};
//#endregion

const meta = preview.meta({
  title: "Pages / SingleMediaItem",
  component: MediaDetailsPage,
  render: (args) => <RefreshablePage {...args} />,
  beforeEach({ args, msw }) {
    msw.use(
      createHasPermissionHandler({
        item: ["delete", "pause", "request", "reset", "resume", "retry"],
      }),
      mockItemRequestChanges(args.data.id).handler,
    );
  },
});

// More Details is on the page twice, beside the overview and below the cast, and one is always hidden
const visible = <T extends Element>(elements: T[]) =>
  elements.filter((element) => element.checkVisibility());

/** Shows a story on a screen wide enough for More Details to sit beside the overview */
const wideScreen = {
  globals: {
    viewport: {
      value: "wide",
    },
  },
  parameters: {
    viewport: {
      options: {
        wide: {
          name: "Wide screen",
          styles: { width: "2560px", height: "1440px" },
          type: "desktop",
        },
      },
    },
  },
} as const;

//#region Movie stories
//#region Unrequested movie
export const UnrequestedMovie = meta.story({
  args: {
    data: unrequestedMovie,
  },
  beforeEach({ args, msw }) {
    msw.use(
      mockItemCast(args.data, movieCast),
      mockItemRecommendations(args.data, movieRecommendations),
      mockSimilarItems(args.data, movieSimilarItems),
      api.query(GET_MEDIA_ITEM_ACTIONS, () =>
        HttpResponse.json({ data: { itemRequestByExternalIds: null } }),
      ),
    );

    const itemRequestChanges = mockItemRequestChanges(args.data.id);

    msw.use(
      itemRequestChanges.handler,
      api.mutation(REQUEST_ITEM, () => {
        const mediaItem = {
          id: crypto.randomUUID(),
          state: "indexed",
          isRequested: true,
        } as const;

        const { itemRequestId, handlers } = mockRequestedMovie({
          availableActions: ["delete", "reset", "pause"],
          mediaItem,
        });

        msw.use(
          ...handlers,
          mockMediaItemQuery(args.data, { __typename: "Movie", ...mediaItem }),
        );

        itemRequestChanges.publishChange(itemRequestId);

        return HttpResponse.json({ data: { requestItem: true } });
      }),
    );
  },
});

UnrequestedMovie.test(
  'Requests the movie when the "Request" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /request/iu);

    await expect(
      await canvas.findByText(/request successful/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /indexed/iu }),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("button", { name: /delete/iu }),
    ).toBeInTheDocument();
  },
);

UnrequestedMovie.test(
  "Offers a manual scrape, which adds the movie paused, beside Request",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("button", { name: "Manual Scrape" }),
    ).toBeVisible();
  },
);

UnrequestedMovie.test(
  "Lists only its theatrical, digital and physical release dates",
  async ({ canvas }) => {
    const releases = await canvas.findAllByText(/^[a-z]+ release:$/iu);

    await expect(releases.map(({ textContent }) => textContent)).toStrictEqual([
      "Theatrical Release:",
      "Digital Release:",
      "Physical Release:",
    ]);
  },
);

UnrequestedMovie.test(
  "Links who directed the movie and its cast to their pages",
  async ({ canvas }) => {
    const [director] = visible(
      await canvas.findAllByRole("link", { name: "Andy Muschietti" }),
    );

    await expect(director).toHaveAttribute("href", "/details/person/1500004");
    await expect(
      await canvas.findByRole("link", { name: /jaeden martell/iu }),
    ).toHaveAttribute("href", "/details/person/1500001");
  },
);

UnrequestedMovie.test(
  "Links a movie's genres to the movies in them",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: "Horror" }),
    ).toHaveAttribute("href", "/lists/genres/movies/27");
  },
);

UnrequestedMovie.test(
  "Links to the collection the movie is part of",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: /it collection/iu }),
    ).toHaveAttribute("href", "/details/collection/477208");
  },
);
//#endregion

//#region Foreign movie
/** What shows of the overview's line of details, like its year and runtime */
const shownDetails = (canvas: StoryContext["canvas"]) =>
  visible([...(canvas.getByText("2021").parentElement?.children ?? [])]).map(
    ({ textContent }) => textContent.replace("•", ""),
  );

export const ForeignMovie = UnrequestedMovie.extend({
  args: {
    data: foreignMovie,
  },
});

ForeignMovie.test(
  "Shows what the movie is called where it's from on the asterisk after its title",
  async ({ canvas, userEvent }) => {
    const title = await canvas.findByRole("heading", { name: "The Medium" });
    const asterisk = canvas.getByRole("button", { name: "Original title" });

    await expect(asterisk.getBoundingClientRect().left).toBeCloseTo(
      title.getBoundingClientRect().right,
      0,
    );

    await userEvent.hover(asterisk);

    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Rang Zong (ร่างทรง)",
    );
  },
);

ForeignMovie.test(
  "Shows its language and ratings in the overview while More Details is below the cast",
  async ({ canvas }) => {
    await canvas.findByRole("heading", { name: "Cast" });

    await expect(shownDetails(canvas)).toStrictEqual([
      "2021",
      "131 minutes",
      "TH",
      "R",
      "Released",
    ]);
    await expect(
      visible(
        canvas.getAllByRole("link", {
          name: "Rotten Tomatoes critics logo 85%",
        }),
      ),
    ).toHaveLength(1);
  },
);

export const ForeignMovieOnWideScreen = ForeignMovie.extend(wideScreen);

ForeignMovieOnWideScreen.test(
  "Leaves its details and ratings to More Details when that's beside the overview",
  async ({ canvas }) => {
    await canvas.findByRole("heading", { name: "Cast" });

    await expect(shownDetails(canvas)).toStrictEqual([]);

    const heading = canvas.getByRole("heading", { name: "More Details" });
    const moreDetails = heading.closest("section");
    const [language, ...languages] = visible(canvas.getAllByText("Language"));
    const [critics, ...ratings] = visible(
      canvas.getAllByRole("link", { name: "Rotten Tomatoes critics logo 85%" }),
    );

    await expect(
      canvas.getByText("Runtime").nextElementSibling,
    ).toHaveTextContent("131 minutes");
    await expect(moreDetails).toHaveTextContent("Rated R");
    await expect(language?.nextElementSibling).toHaveTextContent("TH");
    await expect(moreDetails).toContainElement(critics ?? null);
    await expect([...languages, ...ratings]).toHaveLength(0);
  },
);
//#endregion

//#region Movie with recommendations in the library
export const RecommendationsInTheLibrary = UnrequestedMovie.extend({
  beforeEach({ msw }) {
    msw.use(
      createMediaItemStatesHandler([
        {
          __typename: "Movie",
          id: crypto.randomUUID(),
          type: "movie",
          state: "completed",
          isRequested: true,
          primaryExternalId: "clown-in-a-cornfield",
        },
        {
          __typename: "Movie",
          id: crypto.randomUUID(),
          type: "movie",
          state: "scraped",
          isRequested: true,
          primaryExternalId: "it-chapter-2",
        },
      ]),
    );
  },
});

/** The section under a heading, like Recommendations */
const sectionOf = async (canvas: StoryContext["canvas"], heading: string) => {
  const sectionHeading = await canvas.findByRole("heading", { name: heading });
  const section = sectionHeading.closest("section");

  expect.assert(section);

  return within(section);
};

RecommendationsInTheLibrary.test(
  "Marks the recommendations and similar items in the library",
  async ({ canvas }) => {
    const recommendations = await sectionOf(canvas, "Recommendations");
    const similarItems = await sectionOf(canvas, "Similar Items");

    await expect(
      await recommendations.findByText("Completed"),
    ).toBeInTheDocument();
    await expect(await similarItems.findByText("Scraped")).toBeInTheDocument();
  },
);
//#endregion

//#region Completed movie
export const CompletedMovie = UnrequestedMovie.extend({
  args: {
    data: {
      ...UnrequestedMovie.input.args.data,
      id: "completed-movie",
      mediaItem: {
        id: crypto.randomUUID(),
        state: "completed",
        isRequested: true,
        ...movieSource,
      },
    },
  },
  beforeEach({ args, msw }) {
    expect.assert(args.data.mediaItem);

    const { itemRequestId, primaryMediaItemId, publishState, handlers } =
      mockRequestedMovie({
        availableActions: [
          "delete",
          "reset",
          "retry",
          "blacklist_active_stream",
        ],
        mediaItem: args.data.mediaItem,
      });

    const itemRequestChanges = mockItemRequestChanges(args.data.id);

    msw.use(
      ...handlers,
      itemRequestChanges.handler,
      mockMutationWithIdEqualityCheck(
        DELETE_ITEM_REQUEST,
        itemRequestId,
        { removeItemRequest: true },
        () => {
          msw.use(
            api.query(GET_MEDIA_ITEM_ACTIONS, () =>
              HttpResponse.json({ data: { itemRequestByExternalIds: null } }),
            ),
            mockMediaItemQuery(args.data, null),
            mockItemSeasonStates(null),
          );

          itemRequestChanges.publishChange(itemRequestId);
        },
      ),
      mockMutationWithIdEqualityCheck(
        RESET_ITEM,
        primaryMediaItemId,
        {
          resetMediaItem: [
            {
              __typename: "Movie",
              id: primaryMediaItemId,
              state: "indexed",
            },
          ],
        },
        () => {
          publishState("indexed");
        },
      ),
      mockMutationWithIdEqualityCheck(
        RETRY_ITEM,
        primaryMediaItemId,
        {
          retryMediaItem: {
            __typename: "Movie",
            id: primaryMediaItemId,
            state: "indexed",
          },
        },
        () => {
          publishState("indexed");
        },
      ),
      mockMutationWithIdEqualityCheck(
        BLACKLIST_ACTIVE_STREAM,
        primaryMediaItemId,
        { blacklistActiveStream: true },
        () => {
          publishState("scraped");
        },
      ),
    );
  },
});

CompletedMovie.test(
  'Resets the item when the "Reset" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /reset/iu);

    await expect(
      await canvas.findByText(/reset successful/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /indexed/iu }),
    ).toBeInTheDocument();
  },
);

CompletedMovie.test(
  'Retries the item when the "Retry" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /retry/iu);

    await expect(
      await canvas.findByText(/item retried successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /indexed/iu }),
    ).toBeInTheDocument();
  },
);

CompletedMovie.test(
  'Deletes the item when the "Delete" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /delete/iu);

    await expect(
      await canvas.findByText(/item deleted successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("button", { name: /request/iu }),
    ).toBeInTheDocument();

    await waitFor(async () => {
      await expect(
        canvas.queryByRole("status", { name: /completed/iu }),
      ).not.toBeInTheDocument();
    });
  },
);

CompletedMovie.test(
  'Blacklists the active stream when the "Blacklist Active Stream" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /blacklist active stream/iu);

    await expect(
      await canvas.findByText(/active stream blacklisted successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /scraped/iu }),
    ).toBeInTheDocument();
  },
);

CompletedMovie.test(
  'Shows an error when the "Blacklist Active Stream" action fails',
  async ({ args, canvas, canvasElement, msw, userEvent, context }) => {
    expect.assert(args.data.mediaItem);

    msw.use(
      mockMutationWithIdEqualityCheck(
        BLACKLIST_ACTIVE_STREAM,
        args.data.mediaItem.id,
        { blacklistActiveStream: false },
      ),
    );

    await confirmItemAction(context, /blacklist active stream/iu);

    await expect(
      await within(canvasElement.ownerDocument.body).findByText(
        /failed to blacklist the active stream/iu,
      ),
    ).toBeInTheDocument();

    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      "alertdialog",
      { name: /blacklisting/iu },
    );

    await userEvent.click(
      within(dialog).getByRole("button", { name: /cancel/iu }),
    );

    await expect(
      await canvas.findByRole("status", { name: /completed/iu }),
    ).toBeInTheDocument();
  },
);

CompletedMovie.test(
  "Shows the file riven pulled for it",
  async ({ canvas }) => {
    const [file] = movieSource.mediaEntries;

    expect.assert(file);

    // Retried, as the page can be hidden for a moment while it loads
    await waitFor(async () => {
      await expect(
        visible(canvas.getAllByText(file.originalFilename)),
      ).toHaveLength(1);
      await expect(
        visible(canvas.getAllByText("58.3 GiB · via TorBox")),
      ).toHaveLength(1);
    });
  },
);
//#endregion

//#region Completed movie on a wide screen
export const CompletedMovieOnWideScreen = CompletedMovie.extend(wideScreen);

CompletedMovieOnWideScreen.test(
  "Shows More Details beside the overview, above the cast",
  async ({ canvas }) => {
    const cast = await canvas.findByRole("heading", { name: "Cast" });
    const moreDetails = canvas.getByRole("heading", { name: "More Details" });

    await expect(moreDetails.getBoundingClientRect().bottom).toBeLessThan(
      cast.getBoundingClientRect().top,
    );
  },
);
//#endregion

//#region Paused movie
export const PausedMovie = UnrequestedMovie.extend({
  args: {
    data: {
      ...UnrequestedMovie.input.args.data,
      id: "paused-movie",
      mediaItem: {
        id: crypto.randomUUID(),
        state: "paused",
        isRequested: true,
      },
    },
  },
  beforeEach({ args, msw }) {
    expect.assert(args.data.mediaItem);

    const { primaryMediaItemId, publishState, handlers } = mockRequestedMovie({
      availableActions: ["delete", "reset", "resume"],
      mediaItem: args.data.mediaItem,
    });

    msw.use(
      ...handlers,
      mockMutationWithIdEqualityCheck(
        RESUME_ITEM,
        primaryMediaItemId,
        {
          resumeMediaItem: {
            __typename: "Movie",
            id: primaryMediaItemId,
            state: "scraped",
          },
        },
        () => {
          publishState("scraped");
        },
      ),
    );
  },
});

PausedMovie.test(
  'Resumes the item when the "Resume" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /resume/iu);

    await expect(
      await canvas.findByText(/item resumed successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /scraped/iu }),
    ).toBeInTheDocument();
  },
);
//#endregion

//#region Scraped movie
export const ScrapedMovie = UnrequestedMovie.extend({
  args: {
    data: {
      ...UnrequestedMovie.input.args.data,
      id: "scraped-movie",
      mediaItem: {
        id: crypto.randomUUID(),
        state: "scraped",
        isRequested: true,
      },
    },
  },
  beforeEach({ args, msw }) {
    expect.assert(args.data.mediaItem);

    const { primaryMediaItemId, publishState, handlers } = mockRequestedMovie({
      availableActions: ["delete", "reset", "pause"],
      mediaItem: args.data.mediaItem,
    });

    msw.use(
      ...handlers,
      mockMutationWithIdEqualityCheck(
        PAUSE_ITEM,
        primaryMediaItemId,
        {
          pauseMediaItem: {
            __typename: "Movie",
            id: primaryMediaItemId,
            state: "paused",
          },
        },
        () => {
          publishState("paused");
        },
      ),
    );
  },
});

ScrapedMovie.test(
  'Pauses the item when the "Pause" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /pause/iu);

    await expect(
      await canvas.findByText(/item paused successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /paused/iu }),
    ).toBeInTheDocument();
  },
);
//#endregion
//#endregion

//#region Show stories
//#region Unrequested show
export const UnrequestedShow = meta.story({
  args: {
    data: unrequestedShow,
  },
  beforeEach({ args, msw }) {
    msw.use(
      ...mockItemSeasons(args.data.id),
      mockItemCast(args.data, showCast),
      mockItemRecommendations(args.data, []),
      mockSimilarItems(args.data, []),
      api.query(GET_MEDIA_ITEM_ACTIONS, () =>
        HttpResponse.json({ data: { itemRequestByExternalIds: null } }),
      ),
    );

    const itemRequestChanges = mockItemRequestChanges(args.data.id);

    msw.use(
      itemRequestChanges.handler,
      api.mutation(REQUEST_ITEM, () => {
        const mediaItem = {
          id: crypto.randomUUID(),
          state: "indexed",
          isRequested: true,
        } as const;

        const { itemRequestId, handlers } = mockRequestedShow({
          availableActions: ["delete", "reset", "pause"],
          mediaItem,
          seasons: [
            { state: "indexed", isRequested: true, completedEpisodeCount: 0 },
            null,
          ],
        });

        msw.use(
          ...handlers,
          mockMediaItemQuery(args.data, { __typename: "Show", ...mediaItem }),
        );

        itemRequestChanges.publishChange(itemRequestId);

        return HttpResponse.json({ data: { requestItem: true } });
      }),
    );
  },
});

UnrequestedShow.test(
  "Links a show's genres to the shows in them",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: "Action" }),
    ).toHaveAttribute("href", "/lists/genres/shows/10759");
  },
);

UnrequestedShow.test(
  'Requests the show when the "Request" button is clicked',
  async ({ canvas, context }) => {
    await requestItemSeasons(context, new Set([1]));

    await expect(
      await canvas.findByText(/request successful/iu),
    ).toBeInTheDocument();

    // The show and its requested season are both indexed
    await waitFor(async () => {
      await expect(
        canvas.getAllByRole("status", { name: /indexed/iu }),
      ).toHaveLength(2);
    });

    await expect(
      await canvas.findByRole("button", { name: /delete/iu }),
    ).toBeInTheDocument();
  },
);

UnrequestedShow.test(
  "Links each season to the address with it open",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: /season 2/iu }),
    ).toHaveAttribute("href", "/details/media/show/unrequested-show/seasons/2");
  },
);

UnrequestedShow.test(
  "Shows the show's status, when it aired, where, and who made it",
  async ({ canvas }) => {
    // Retried, as the page can be hidden for a moment while it loads
    await waitFor(async () => {
      await expect(visible(canvas.getAllByText("Ended"))).toHaveLength(1);
      await expect(visible(canvas.getAllByText("Last aired"))).toHaveLength(1);
      await expect(visible(canvas.getAllByText("Netflix"))).toHaveLength(1);
      await expect(
        visible(canvas.getAllByRole("link", { name: "Christian Linke" })),
      ).toHaveLength(1);
    });
  },
);

UnrequestedShow.test(
  "Links each of the show's creators and cast to their page",
  async ({ canvas }) => {
    const [creator] = visible(
      await canvas.findAllByRole("link", { name: "Alex Yee" }),
    );

    await expect(creator).toHaveAttribute("href", "/details/person/2140903");
    await expect(
      await canvas.findByRole("link", { name: /hailee steinfeld/iu }),
    ).toHaveAttribute("href", "/details/person/1500102");
  },
);
//#endregion

//#region Completed show
export const CompletedShow = UnrequestedShow.extend({
  args: {
    data: {
      ...UnrequestedShow.input.args.data,
      id: "completed-show",
      mediaItem: {
        id: crypto.randomUUID(),
        state: "completed",
        isRequested: true,
      },
    },
  },
  beforeEach({ args, msw }) {
    expect.assert(args.data.mediaItem);

    const { itemRequestId, primaryMediaItemId, publishState, handlers } =
      mockRequestedShow({
        availableActions: ["delete", "reset", "retry"],
        mediaItem: args.data.mediaItem,
        seasons: [
          { state: "completed", isRequested: true, completedEpisodeCount: 9 },
          { state: "completed", isRequested: true, completedEpisodeCount: 9 },
        ],
      });

    const itemRequestChanges = mockItemRequestChanges(args.data.id);

    msw.use(
      ...handlers,
      itemRequestChanges.handler,
      mockMutationWithIdEqualityCheck(
        DELETE_ITEM_REQUEST,
        itemRequestId,
        { removeItemRequest: true },
        () => {
          msw.use(
            api.query(GET_MEDIA_ITEM_ACTIONS, () =>
              HttpResponse.json({ data: { itemRequestByExternalIds: null } }),
            ),
            mockMediaItemQuery(args.data, null),
            mockItemSeasonStates(null),
          );

          itemRequestChanges.publishChange(itemRequestId);
        },
      ),
      mockMutationWithIdEqualityCheck(
        RESET_ITEM,
        primaryMediaItemId,
        {
          resetMediaItem: [
            {
              __typename: "Show",
              id: primaryMediaItemId,
              state: "indexed",
            },
          ],
        },
        () => {
          publishState("indexed");
        },
      ),
      mockMutationWithIdEqualityCheck(
        RETRY_ITEM,
        primaryMediaItemId,
        {
          retryMediaItem: {
            __typename: "Show",
            id: primaryMediaItemId,
            state: "indexed",
          },
        },
        () => {
          publishState("indexed");
        },
      ),
    );
  },
});

CompletedShow.test(
  'Resets the item when the "Reset" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /reset/iu);

    await expect(
      await canvas.findByText(/reset successful/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /indexed/iu }),
    ).toBeInTheDocument();
  },
);

CompletedShow.test(
  'Retries the item when the "Retry" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /retry/iu);

    await expect(
      await canvas.findByText(/item retried successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /indexed/iu }),
    ).toBeInTheDocument();
  },
);

CompletedShow.test(
  'Deletes the item when the "Delete" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /delete/iu);

    await expect(
      await canvas.findByText(/item deleted successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("button", { name: /request/iu }),
    ).toBeInTheDocument();

    await waitFor(async () => {
      await expect(
        canvas.queryByRole("status", { name: /completed/iu }),
      ).not.toBeInTheDocument();
    });
  },
);
//#endregion

//#region Completed show with a season open
/** What the page asks for when either of the show's seasons opens */
function mockCompletedSeasons() {
  const mediaItem = createSeasonInLibrary(
    "completed",
    Array.from({ length: 9 }, () => "completed"),
  );

  return [
    ...mockSeason(firstSeason, { mediaItem }).handlers,
    ...mockSeason(
      { ...firstSeason, id: "2033977", number: 2, title: "Season 2" },
      { mediaItem: { ...mediaItem, id: crypto.randomUUID(), number: 2 } },
    ).handlers,
  ];
}

export const ShowWithOpenSeason = CompletedShow.extend({
  parameters: {
    nextjs: {
      navigation: {
        pathname: "/details/media/show/completed-show/seasons/1/episodes/2",
      },
    },
  },
  beforeEach({ msw }) {
    // The address belongs to the page the tests run in
    spyOn(globalThis.history, "replaceState").mockReturnValue(undefined);

    msw.use(...mockCompletedSeasons());
  },
});

/** Where on the screen the heading of one of the page's sections is */
const topOf = (canvas: StoryContext["canvas"], heading: string) =>
  canvas
    .getByRole("heading", { level: 2, name: heading })
    .getBoundingClientRect().top;

ShowWithOpenSeason.test(
  "Shows the season between the show's posters and its cast",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", {
        name: /some mysteries/iu,
        expanded: true,
      }),
    ).toBeVisible();
    await expect(topOf(canvas, "Season 1")).toBeGreaterThan(
      topOf(canvas, "Seasons"),
    );
    await expect(topOf(canvas, "Cast")).toBeGreaterThan(
      topOf(canvas, "Season 1"),
    );
  },
);

ShowWithOpenSeason.test(
  "Scrolls to the episode that a link opened",
  async ({ canvas }) => {
    const episode = await canvas.findByRole("link", {
      name: /some mysteries/iu,
      expanded: true,
    });

    await waitFor(async () => {
      const row = episode.closest("li")?.getBoundingClientRect();

      expect.assert(row);

      await expect(row.top).toBeGreaterThanOrEqual(0);
      await expect(row.bottom).toBeLessThanOrEqual(globalThis.innerHeight);
    });
  },
);

export const CompletedShowOnWideScreen = CompletedShow.extend({
  ...wideScreen,
  beforeEach({ msw }) {
    spyOn(globalThis.history, "replaceState").mockReturnValue(undefined);

    msw.use(...mockCompletedSeasons());
  },
});

CompletedShowOnWideScreen.test(
  "Scrolls the show's seasons to the top of the screen as one opens, and stays there for the next",
  async ({ canvas, userEvent }) => {
    const poster = await canvas.findByRole("link", { name: /season 1/iu });

    await userEvent.click(poster);
    await canvas.findByRole("link", { name: /some mysteries/iu });

    // With as much room above it as the page has around it
    await waitFor(async () => {
      await expect(topOf(canvas, "Seasons")).toBeCloseTo(32, 0);
    });

    await userEvent.click(canvas.getByRole("link", { name: /season 2/iu }));
    await canvas.findByRole("heading", { level: 2, name: "Season 2" });

    await expect(topOf(canvas, "Seasons")).toBeCloseTo(32, 0);
  },
);
//#endregion

//#region Completed show from a pack
/**
 * The show as riven grabbed it in `showPack`: two seasons of nine episodes,
 * each with a 2.1 GiB file from the pack.
 */
const toShowPack = (id: string) => ({
  __typename: "Show" as const,
  id,
  activeStream: showPack,
  seasons: [1, 2].map((season) => ({
    __typename: "Season" as const,
    id: `season-${season.toString()}`,
    episodes: Array.from({ length: 9 }, (_, index) => {
      const episodeId = `season-${season.toString()}-episode-${(index + 1).toString()}`;

      return {
        __typename: "Episode" as const,
        id: episodeId,
        activeStream: showPack,
        mediaEntries: [
          {
            __typename: "MediaEntry" as const,
            id: `${episodeId}-file`,
            fileSize: {
              __typename: "FileSize" as const,
              size: Math.round(2.1 * 1024 ** 3),
            },
            provider: "torbox",
          },
        ],
      };
    }),
  })),
});

export const CompletedShowFromAPack = CompletedShow.extend({
  args: {
    data: {
      ...CompletedShow.input.args.data,
      mediaItem: {
        ...CompletedShow.input.args.data.mediaItem,
        __typename: "Show",
        activeStream: showPack,
      },
    },
  },
  beforeEach({ args, msw }) {
    expect.assert(args.data.mediaItem?.id);

    msw.use(createPackSourceHandler([toShowPack(args.data.mediaItem.id)]));
  },
});

CompletedShowFromAPack.test(
  "Shows the pack riven grabbed the whole show in",
  async ({ canvas }) => {
    // Retried, as the pack loads after the page
    await waitFor(async () => {
      await expect(
        visible(
          canvas.getAllByText(
            "Arcane.S01-S02.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-FLUX",
          ),
        ),
      ).toHaveLength(1);
      await expect(
        visible(canvas.getAllByText("37.8 GiB · 18 files · via TorBox")),
      ).toHaveLength(1);
    });
  },
);
//#endregion

//#region Paused show
export const PausedShow = UnrequestedShow.extend({
  args: {
    data: {
      ...UnrequestedShow.input.args.data,
      id: "paused-show",
      mediaItem: {
        id: crypto.randomUUID(),
        state: "paused",
        isRequested: true,
      },
    },
  },
  beforeEach({ args, msw }) {
    expect.assert(args.data.mediaItem);

    const { primaryMediaItemId, publishState, handlers } = mockRequestedShow({
      availableActions: ["delete", "reset", "resume"],
      mediaItem: args.data.mediaItem,
      seasons: [
        { state: "completed", isRequested: true, completedEpisodeCount: 9 },
        { state: "paused", isRequested: true, completedEpisodeCount: 5 },
      ],
    });

    msw.use(
      ...handlers,
      mockMutationWithIdEqualityCheck(
        RESUME_ITEM,
        primaryMediaItemId,
        {
          resumeMediaItem: {
            __typename: "Show",
            id: primaryMediaItemId,
            state: "scraped",
          },
        },
        () => {
          publishState("scraped");
        },
      ),
    );
  },
});

PausedShow.test(
  'Resumes the item when the "Resume" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /resume/iu);

    await expect(
      await canvas.findByText(/item resumed successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /scraped/iu }),
    ).toBeInTheDocument();
  },
);
//#endregion

//#region Scraped show
export const ScrapedShow = UnrequestedShow.extend({
  args: {
    data: {
      ...UnrequestedShow.input.args.data,
      id: "scraped-show",
      mediaItem: {
        id: crypto.randomUUID(),
        state: "scraped",
        isRequested: true,
      },
    },
  },
  beforeEach({ args, msw }) {
    expect.assert(args.data.mediaItem);

    const { primaryMediaItemId, publishState, handlers } = mockRequestedShow({
      availableActions: ["delete", "reset", "pause"],
      mediaItem: args.data.mediaItem,
      seasons: [
        { state: "scraped", isRequested: true, completedEpisodeCount: 0 },
        { state: "scraped", isRequested: true, completedEpisodeCount: 0 },
      ],
    });

    msw.use(
      ...handlers,
      mockMutationWithIdEqualityCheck(
        PAUSE_ITEM,
        primaryMediaItemId,
        {
          pauseMediaItem: {
            __typename: "Show",
            id: primaryMediaItemId,
            state: "paused",
          },
        },
        () => {
          publishState("paused");
        },
      ),
    );
  },
});

ScrapedShow.test(
  'Pauses the item when the "Pause" button is clicked',
  async ({ canvas, context }) => {
    await confirmItemAction(context, /pause/iu);

    await expect(
      await context.canvas.findByText(/item paused successfully/iu),
    ).toBeInTheDocument();

    await expect(
      await canvas.findByRole("status", { name: /paused/iu }),
    ).toBeInTheDocument();
  },
);
//#endregion

//#endregion
