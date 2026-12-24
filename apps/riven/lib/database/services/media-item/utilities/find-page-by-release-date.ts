import { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { Cursor } from "@mikro-orm/core";
import z from "zod";

import type { EntityManager, FilterQuery } from "@mikro-orm/core";

/** Where a page ends: the release date, if any, and the ID of its last item. */
const ReleaseDateCursor = z.tuple([z.date().nullable(), UUID]);

const cursorOf = (item: MediaItem | undefined) =>
  item ? Cursor.encode([item.releaseDate, item.id]) : null;

/** The items that come after the cursor's: released earlier, or with no date. */
function isAfter(cursor: string): FilterQuery<MediaItem> {
  const [releaseDate, id] = ReleaseDateCursor.parse(Cursor.decode(cursor));

  if (!releaseDate) {
    return { releaseDate: null, id: { $gt: id } };
  }

  return {
    $or: [
      { releaseDate: { $lt: releaseDate } },
      { releaseDate, id: { $gt: id } },
      { releaseDate: null },
    ],
  };
}

/** The items that come before the cursor's: released later. */
function isBefore(cursor: string): FilterQuery<MediaItem> {
  const [releaseDate, id] = ReleaseDateCursor.parse(Cursor.decode(cursor));

  if (!releaseDate) {
    return {
      $or: [
        { releaseDate: { $ne: null } },
        { releaseDate: null, id: { $lt: id } },
      ],
    };
  }

  return {
    $or: [
      { releaseDate: { $gt: releaseDate } },
      { releaseDate, id: { $lt: id } },
    ],
  };
}

/**
 * Finds a page of the items released last first. Those without a release date
 * come at the end.
 *
 * MikroORM has cursors too, but they can't carry on from a missing value: they
 * leave out what comes after it.
 */
export async function findPageByReleaseDate(
  em: EntityManager,
  where: FilterQuery<MediaItem>,
  {
    before,
    after,
    itemsPerPage,
  }: {
    before: string | null;
    after: string | null;
    itemsPerPage: number;
  },
) {
  const isBackwards = before !== null;
  const position = [
    ...(before === null ? [] : [isBefore(before)]),
    ...(after === null ? [] : [isAfter(after)]),
  ];
  const totalCount = await em.count(MediaItem, where);
  const foundItems = await em.find(
    MediaItem,
    { $and: [where, ...position] },
    {
      orderBy: isBackwards
        ? [{ releaseDate: "asc nulls first" }, { id: "desc" }]
        : [{ releaseDate: "desc nulls last" }, { id: "asc" }],
      // One more than fits, which tells whether there's another page
      limit: itemsPerPage + 1,
    },
  );
  const hasMore = foundItems.length > itemsPerPage;
  const items = foundItems.slice(0, itemsPerPage);

  if (isBackwards) {
    items.reverse();
  }

  return {
    items,
    totalCount,
    length: items.length,
    startCursor: cursorOf(items[0]),
    endCursor: cursorOf(items.at(-1)),
    hasNextPage: isBackwards || hasMore,
    hasPrevPage: isBackwards ? hasMore : after !== null,
  };
}
