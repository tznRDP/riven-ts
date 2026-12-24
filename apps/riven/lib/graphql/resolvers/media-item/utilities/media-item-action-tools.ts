import type { MediaItemService } from "#database/services/media-item/media-item.service.ts";
import type { ApolloServerContext } from "#graphql/context.ts";

/** What the actions on a media item work with, from the GraphQL context. */
export interface MediaItemActionTools {
  logger: ApolloServerContext["logger"];
  mediaItemService: MediaItemService;
}
