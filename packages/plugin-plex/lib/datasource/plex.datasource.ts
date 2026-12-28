import { BaseDataSource } from "@repo/util-plugin-sdk";

import path from "node:path";

import { LibraryItemsResponse } from "../schemas/library-items-response.schema.ts";
import { LibrarySectionsResponse } from "../schemas/library-sections-response.schema.ts";

import type { PlexSettings } from "../plex-settings.schema.ts";
import type { AugmentedRequest } from "@apollo/datasource-rest";
import type { ValueOrPromise } from "@apollo/datasource-rest/dist/RESTDataSource.js";

class PlexAPIError extends Error {
  public override name = "PlexAPIError";
}

export class PlexAPI extends BaseDataSource<PlexSettings> {
  public override baseURL = this.settings.plexServerUrl;

  public override serviceName = "Plex";

  protected override willSendRequest(
    _path: string,
    requestOpts: AugmentedRequest,
  ): ValueOrPromise<void> {
    requestOpts.headers["x-plex-token"] = this.settings.plexToken;
    requestOpts.headers["accept"] = "application/json";
  }

  /** Where Plex has a file or folder of Riven's VFS */
  public getPlexPath(vfsPath: string) {
    return path.join(this.settings.plexLibraryPath, vfsPath);
  }

  /** The key of the library that a folder of Riven's VFS is in */
  async #getSectionKey(sectionPath: string) {
    const response = await this.get<unknown>(`library/sections`);
    const sections = LibrarySectionsResponse.parse(response);
    const fullPath = this.getPlexPath(sectionPath);

    for (const directory of sections.MediaContainer?.Directory ?? []) {
      for (const location of directory.Location ?? []) {
        const relativePath = path.relative(location.path as string, fullPath);
        const isInLocation =
          relativePath !== ".." &&
          !relativePath.startsWith(`..${path.sep}`) &&
          !path.isAbsolute(relativePath);

        if (isInLocation) {
          if (!directory.key) {
            throw new PlexAPIError(
              `Directory key is missing for path: ${fullPath}`,
            );
          }

          return directory.key;
        }
      }
    }

    throw new PlexAPIError(
      `No matching library section found for path: ${sectionPath}`,
    );
  }

  public async updateSection(sectionPath: string) {
    const sectionKey = await this.#getSectionKey(sectionPath);

    await this.post<unknown>(`library/sections/${sectionKey}/refresh`, {
      params: { path: this.getPlexPath(sectionPath) },
    });
  }

  /**
   * The movies or episodes with more than one version, in the library that a
   * folder of Riven's VFS is in. Plex also counts versions whose file is gone.
   */
  public async getItemsWithSeveralVersions(
    sectionPath: string,
    type: "movie" | "episode",
  ) {
    const sectionKey = await this.#getSectionKey(sectionPath);
    const response = await this.get<unknown>(
      `library/sections/${sectionKey}/all`,
      {
        params:
          type === "movie"
            ? { type: "1", duplicate: "1" }
            : { type: "4", "episode.duplicate": "1" },
      },
    );

    return LibraryItemsResponse.parse(response).MediaContainer.Metadata;
  }

  /** The versions of a movie or episode, once Plex has checked their files */
  public async getVersions(ratingKey: string) {
    const response = await this.get<unknown>(`library/metadata/${ratingKey}`, {
      params: { checkFiles: "1" },
    });

    return LibraryItemsResponse.parse(response).MediaContainer.Metadata.flatMap(
      ({ Media }) => Media,
    );
  }

  /**
   * Removes a version of a movie or episode from Plex, like deleting it in its
   * Get Info. If the version's file still exists, Plex deletes that as well.
   */
  public async removeVersion(ratingKey: string, versionId: number) {
    await this.delete<unknown>(
      `library/metadata/${ratingKey}/media/${versionId.toString()}`,
    );
  }

  public override async validate() {
    try {
      const response = await this.get<unknown>(`library/sections`);

      return LibrarySectionsResponse.safeParse(response).success;
    } catch (error) {
      this.logger.error("Plex validation error", { err: error });

      return false;
    }
  }
}
