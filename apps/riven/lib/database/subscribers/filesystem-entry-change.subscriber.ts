import {
  FileSystemEntry,
  MediaEntry,
  MediaItem,
  SubtitleEntry,
} from "@repo/util-plugin-sdk/dto/entities";

import { ChangeSetType } from "@mikro-orm/core";

import { forgetAttributes } from "#vfs/utilities/attr-cache.ts";
import { getVfsPath } from "#vfs/utilities/get-vfs-path.ts";

import type {
  EntityManager,
  EntityName,
  EventArgs,
  EventSubscriber,
  FlushEventArgs,
  TransactionEventArgs,
  UnitOfWork,
} from "@mikro-orm/core";
import type { UUID } from "node:crypto";

/**
 * Has the VFS forget what it cached about each file that's added or removed, and about its folders, once the
 * transaction has committed, so whoever looks next, like a media server that's told to scan, gets what's there now.
 */
export class FilesystemEntryChangeSubscriber implements EventSubscriber<FileSystemEntry> {
  /** Where the files that were added or removed are in the VFS */
  readonly #changedPaths = new WeakMap<EntityManager, Set<string>>();

  public getSubscribedEntities(): EntityName<FileSystemEntry>[] {
    return [MediaEntry, SubtitleEntry];
  }

  public afterCreate({ em, entity }: EventArgs<FileSystemEntry>) {
    this.#trackPath(em, getVfsPath(entity));
  }

  public async onFlush({ em, uow }: FlushEventArgs) {
    for (const entry of await this.#findRemovedEntries(em, uow)) {
      this.#trackPath(em, getVfsPath(entry));
    }
  }

  public afterTransactionCommit({ em }: TransactionEventArgs) {
    for (const path of this.#changedPaths.get(em) ?? []) {
      forgetAttributes(path);
    }

    this.#changedPaths.delete(em);
  }

  public afterTransactionRollback({ em }: TransactionEventArgs) {
    this.#changedPaths.delete(em);
  }

  /**
   * The entries that are about to be removed, as they are in the database. They can be missing from the flush, or be
   * references that know neither their path nor whose they are, and loading those would bring them back.
   */
  async #findRemovedEntries(em: EntityManager, uow: UnitOfWork) {
    const removedIds = uow
      .getChangeSets()
      .filter(
        ({ type }) =>
          type === ChangeSetType.DELETE || type === ChangeSetType.DELETE_EARLY,
      )
      .map(({ entity }) => entity)
      .filter((entity) => entity instanceof FileSystemEntry)
      .map(({ id }) => id);

    // Clearing an item's entries without loading them first, like a reset does, removes them all in one query. What's
    // in the collection by then was added after that
    const ownerIds: UUID[] = [];
    const addedIds: UUID[] = [];

    for (const collection of uow.getCollectionUpdates()) {
      if (
        collection.owner instanceof MediaItem &&
        collection.property.name === "filesystemEntries" &&
        collection.getSnapshot() === undefined
      ) {
        ownerIds.push(collection.owner.id);
        addedIds.push(
          ...collection
            .getItems(false)
            .filter((entry) => entry instanceof FileSystemEntry)
            .map(({ id }) => id),
        );
      }
    }

    if (removedIds.length === 0 && ownerIds.length === 0) {
      return [];
    }

    return em.fork({ keepTransactionContext: true }).find(
      FileSystemEntry,
      {
        $or: [
          { id: { $in: removedIds } },
          { mediaItem: { $in: ownerIds }, id: { $nin: addedIds } },
        ],
      },
      { populate: ["mediaItem"] },
    );
  }

  #trackPath(em: EntityManager, path: string) {
    const paths = this.#changedPaths.get(em) ?? new Set<string>();

    paths.add(path);

    this.#changedPaths.set(em, paths);
  }
}
