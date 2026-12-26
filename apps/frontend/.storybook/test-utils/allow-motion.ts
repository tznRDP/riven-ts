import { spyOn } from "storybook/test";

/**
 * Lets a test see how things move. The stories run as for a viewer who prefers
 * reduced motion, so their snapshots don't catch anything on its way.
 */
export function allowMotion() {
  const matchMedia = globalThis.matchMedia.bind(globalThis);

  spyOn(globalThis, "matchMedia").mockImplementation((query) => {
    const list = matchMedia(query);

    return query.includes("reduced-motion")
      ? Object.defineProperty(list, "matches", { value: false })
      : list;
  });
}
