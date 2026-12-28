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

interface PendingChanges {
  /** Where the files that were added or removed are in the VFS */
  paths: Set<string>;
  /** The file each movie or episode lost */
  removedFiles: Map<UUID, string>;
}

/**
 * Has the VFS forget what it cached about each file that's added or removed, and about its folders, once the
 * transaction has committed, so whoever looks next, like a media server that's told to scan, gets what's there now.
 *
 * The file a movie or episode loses is noted, to tell which one a later download replaces.
 */
export class FilesystemEntryChangeSubscriber implements EventSubscriber<FileSystemEntry> {
  readonly #pendingChanges = new WeakMap<EntityManager, PendingChanges>();

  public getSubscribedEntities(): EntityName<FileSystemEntry>[] {
    return [MediaEntry, SubtitleEntry];
  }

  public afterCreate({ em, entity }: EventArgs<FileSystemEntry>) {
    this.#getPendingChanges(em).paths.add(getVfsPath(entity));
  }

  public async onFlush({ em, uow }: FlushEventArgs) {
    const removedEntries = await this.#findRemovedEntries(em, uow);

    if (removedEntries.length === 0) {
      return;
    }

    const changes = this.#getPendingChanges(em);

    for (const entry of removedEntries) {
      const path = getVfsPath(entry);

      changes.paths.add(path);

      if (entry instanceof MediaEntry) {
        changes.removedFiles.set(entry.mediaItem.id, path);
      }
    }
  }

  public async afterTransactionCommit({ em }: TransactionEventArgs) {
    const changes = this.#pendingChanges.get(em);

    if (!changes) {
      return;
    }

    this.#pendingChanges.delete(em);

    for (const path of changes.paths) {
      forgetAttributes(path);
    }

    if (changes.removedFiles.size > 0) {
      const { noteRemovedFiles } =
        await import("#database/services/media-entry/utilities/replaced-files.ts");

      await noteRemovedFiles(changes.removedFiles);
    }
  }

  public afterTransactionRollback({ em }: TransactionEventArgs) {
    this.#pendingChanges.delete(em);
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

  #getPendingChanges(em: EntityManager) {
    const changes = this.#pendingChanges.get(em) ?? {
      paths: new Set(),
      removedFiles: new Map(),
    };

    this.#pendingChanges.set(em, changes);

    return changes;
  }
}
