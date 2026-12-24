import { RequirePermissions } from "@repo/util-plugin-sdk";
import { ItemRequest } from "@repo/util-plugin-sdk/dto/entities";

import {
  Arg,
  Args,
  Authorized,
  Ctx,
  ID,
  Mutation,
  Query,
  Resolver,
  Root,
  Subscription,
} from "type-graphql";

import { ExternalIdsArgs } from "#graphql/args/external-ids.args.ts";
import { mediaItemActionPermissions } from "#graphql/auth/media-item-action-permissions.ts";
import { CoreContext } from "#graphql/decorators/core-context.ts";
import { getExternalIdTopics } from "#graphql/pubsub.ts";

import { RequestItemInput } from "./inputs/request-item.input.ts";
import { removeRequest } from "./utilities/remove-request.ts";

import type { ApolloServerContext } from "#graphql/context.ts";
import type { GraphQLContext } from "@repo/util-plugin-sdk/types/graphql-context";
import type { UUID } from "node:crypto";
import type { SubscribeResolverData } from "type-graphql";

@Authorized()
@Resolver(() => ItemRequest)
export class ItemRequestResolver {
  @Subscription(() => ID, {
    description:
      "Emits the ID of the item request with the given external ID whenever it is created, updated, indexed or removed. Only the first provided external ID is used, in the order TMDB, TVDB, IMDB.",
    topics: "ITEM_REQUEST_CHANGED",
    topicId: ({ args }: SubscribeResolverData<unknown, ExternalIdsArgs>) => {
      const [topic] = getExternalIdTopics(args);

      if (!topic) {
        throw new Error("At least one external ID must be provided");
      }

      return topic;
    },
  })
  public itemRequestChanged(
    @Args(() => ExternalIdsArgs) _externalIds: ExternalIdsArgs,
    @Root() itemRequestId: UUID,
  ) {
    return itemRequestId;
  }

  @Query(() => ItemRequest, { nullable: true })
  public async itemRequestByExternalIds(
    @CoreContext() { services: { itemRequestService } }: CoreContext,
    @Args(() => ExternalIdsArgs) externalIds: ExternalIdsArgs,
  ) {
    return itemRequestService.getItemRequestByExternalIds(externalIds);
  }

  @RequirePermissions(mediaItemActionPermissions.requestSingle)
  @Mutation(() => Boolean)
  public requestItem(
    @Arg("input", () => RequestItemInput)
    input: RequestItemInput,
    @Ctx() { sendEvent }: GraphQLContext,
  ) {
    sendEvent({
      item: {
        requestedBy: input.requestedBy,
        tmdbId: input.tmdbId,
        imdbId: input.imdbId,
        tvdbId: input.tvdbId,
        ...(input.type === "show"
          ? { type: "show", seasons: input.requestedSeasons }
          : { type: "movie" }),
      },
      type: "riven-external.item-requested",
    });

    return true;
  }

  @RequirePermissions(mediaItemActionPermissions.delete)
  @Mutation(() => Boolean)
  public async removeItemRequest(
    @Arg("itemRequestId", () => ID) itemRequestId: UUID,
    @Ctx() { logger }: ApolloServerContext,
    @CoreContext() coreContext: CoreContext,
  ): Promise<boolean> {
    try {
      await removeRequest(
        await coreContext.services.itemRequestService.getItemRequestById(
          itemRequestId,
        ),
        coreContext,
        logger,
      );

      return true;
    } catch (error) {
      logger.error(`Failed to remove item request with ID ${itemRequestId}`, {
        err: error,
      });

      throw error;
    }
  }
}
