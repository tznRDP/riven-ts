import { LRUCache } from "lru-cache";

import type { Stats } from "@zkochan/fuse-native";
import type { PathLike } from "node:fs";

export const attrCache = new LRUCache<PathLike, Partial<Stats>>({
  ttl: 300_000,
  max: 1000,
  dispose: (_value, key, reason) => {
    if (reason === "delete" && key !== "/") {
      let match = /^.*(?=\/)/u.exec(key.toString());

      if (!match) {
        return;
      }

      while (match) {
        const [matchPath] = match;

        attrCache.delete(matchPath || "/");

        const nextPart = matchPath.split("/").slice(0, -1).join("/");

        match = /^.*(?=\/)/u.exec(nextPart);
      }
    }
  },
});

/** How many times something was forgotten, to tell whether that happened during a lookup */
let forgottenCount = 0;

/**
 * Forgets the cached attributes of a file that was added or removed, and of
 * the folders it's in, as their dates change along with it. Otherwise a media
 * server that's told to scan the folder still gets the old dates, and skips it.
 *
 * @param path Where the file is in the VFS, whether it's cached or not
 */
export function forgetAttributes(path: string) {
  forgottenCount += 1;

  const segments = path.split("/").filter(Boolean);

  for (let depth = segments.length; depth >= 0; depth -= 1) {
    attrCache.delete(`/${segments.slice(0, depth).join("/")}`);
  }
}

/**
 * Looks up a path's attributes and caches them, unless something was forgotten
 * in the meantime, as the attributes can be from before that.
 */
export async function lookUpAttributes(
  path: string,
  lookUp: () => Promise<Partial<Stats>>,
) {
  const forgottenCountBefore = forgottenCount;
  const attributes = await lookUp();

  if (forgottenCount === forgottenCountBefore) {
    attrCache.set(path, attributes);
  }

  return attributes;
}
