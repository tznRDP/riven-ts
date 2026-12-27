/**
 * Merges lists by taking one from each in turn, so they all start near the
 * top. Once a list runs out, the others go on without it.
 */
export function interleave<T>(lists: readonly (readonly T[])[]) {
  const longest = Math.max(0, ...lists.map((list) => list.length));

  return Array.from({ length: longest }, (_, index) =>
    lists.flatMap((list) => list.slice(index, index + 1)),
  ).flat();
}
