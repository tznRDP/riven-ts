import { HttpResponse, http } from "msw/http";

import type { LibraryItemsResponse } from "../schemas/library-items-response.schema.ts";
import type { LibrarySectionsResponse } from "../schemas/library-sections-response.schema.ts";

const serverUrl = "http://localhost:32400";
const libraryPath = "plex-library-path";

interface PlexFile {
  path: string;
  /** Whether the file is there. Plex can open every file that is. */
  exists: boolean;
}

interface PlexVersion {
  id: number;
  files: PlexFile[];
}

interface PlexItem {
  ratingKey: string;
  type: "movie" | "episode";
  versions: PlexVersion[];
}

/** A Plex server with a library for movies and one for shows, which keeps track of what it's asked to do */
export class PlexLibrary {
  public items: PlexItem[] = [];

  /** What happens when Plex scans a folder */
  public onScan: ((folder: string) => void) | undefined;

  public readonly scannedFolders: string[] = [];

  public readonly removedVersions: string[] = [];

  /** How often it was asked for what has more than one version */
  public listCount = 0;

  public readonly handlers = [
    http.get(`${serverUrl}/library/sections`, () =>
      HttpResponse.json<LibrarySectionsResponse>({
        MediaContainer: {
          Directory: [
            { key: "1", Location: [{ id: 1, path: `${libraryPath}/movies` }] },
            { key: "2", Location: [{ id: 2, path: `${libraryPath}/shows` }] },
          ],
        },
      }),
    ),
    http.get(
      `${serverUrl}/library/sections/:key/all`,
      ({ params, request }) => {
        const query = Object.fromEntries(new URL(request.url).searchParams);
        const type = params["key"] === "1" ? "movie" : "episode";
        const isRightQuery =
          type === "movie"
            ? query["type"] === "1" && query["duplicate"] === "1"
            : query["type"] === "4" && query["episode.duplicate"] === "1";

        if (!isRightQuery) {
          return HttpResponse.json(null, { status: 400 });
        }

        this.listCount += 1;

        return HttpResponse.json<LibraryItemsResponse>({
          MediaContainer: {
            Metadata: this.items
              .filter((item) => item.type === type && item.versions.length > 1)
              .map((item) => this.#toMetadata(item, false)),
          },
        });
      },
    ),
    http.get(
      `${serverUrl}/library/metadata/:ratingKey`,
      ({ params, request }) => {
        const item = this.#getItem(params["ratingKey"]);
        const hasCheckedFiles =
          new URL(request.url).searchParams.get("checkFiles") === "1";

        return HttpResponse.json<LibraryItemsResponse>({
          MediaContainer: {
            Metadata: item ? [this.#toMetadata(item, hasCheckedFiles)] : [],
          },
        });
      },
    ),
    http.delete(
      `${serverUrl}/library/metadata/:ratingKey/media/:versionId`,
      ({ params }) => {
        const item = this.#getItem(params["ratingKey"]);
        const id = Number(params["versionId"]);

        if (!item?.versions.some((version) => version.id === id)) {
          return new HttpResponse(null, { status: 404 });
        }

        item.versions = item.versions.filter((version) => version.id !== id);

        this.removedVersions.push(`${item.ratingKey}/${id.toString()}`);

        return new HttpResponse(null, { status: 200 });
      },
    ),
    http.post(`${serverUrl}/library/sections/:key/refresh`, ({ request }) => {
      const folder = new URL(request.url).searchParams.get("path") ?? "";

      this.scannedFolders.push(folder);

      this.onScan?.(folder);

      return new HttpResponse(null, { status: 200 });
    }),
  ];

  /** Adds a movie or episode with a version for each of the files */
  public addItem(
    ratingKey: string,
    type: PlexItem["type"],
    versions: Record<number, PlexFile[]>,
  ) {
    const item: PlexItem = {
      ratingKey,
      type,
      versions: Object.entries(versions).map(([id, files]) => ({
        id: Number(id),
        files,
      })),
    };

    this.items.push(item);

    return item;
  }

  #getItem(ratingKey: unknown) {
    return this.items.find((item) => item.ratingKey === ratingKey);
  }

  #toMetadata({ ratingKey, versions }: PlexItem, hasCheckedFiles: boolean) {
    return {
      ratingKey,
      Media: versions.map(({ id, files }) => ({
        id,
        Part: files.map(({ path, exists }) => ({
          file: `${libraryPath}${path}`,
          ...(hasCheckedFiles && { exists, accessible: exists }),
        })),
      })),
    };
  }
}
