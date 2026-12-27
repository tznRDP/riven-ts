/**
 * Items as an item grid takes them, by type and ID, as a movie's and a show's
 * ID can be the same.
 */
export const toItemMap = <T extends { id: string; type: string }>(
  items: readonly T[],
) => new Map(items.map((item) => [`${item.type}:${item.id}`, item]));
