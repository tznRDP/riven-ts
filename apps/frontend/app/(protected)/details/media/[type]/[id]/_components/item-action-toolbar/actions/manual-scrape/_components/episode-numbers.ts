/** The longest run of episodes a range like `1-24` may cover */
const MAX_RANGE_LENGTH = 100;

/**
 * Reads the episodes typed for a file: `5`, a double episode like `22-23`,
 * or a list like `1, 3`. An `E` before a number is fine.
 *
 * @returns The episode numbers in order, or `null` if the text isn't episodes
 */
export function parseEpisodeNumbers(text: string): number[] | null {
  const numbers = new Set<number>();

  for (const part of text.split(",")) {
    const bounds = part
      .split(/[-–]/u)
      .map((bound) => bound.trim().replace(/^e/iu, ""));

    if (bounds.length > 2 || !bounds.every((bound) => /^\d+$/u.test(bound))) {
      return null;
    }

    const [start = 0, end = start] = bounds.map(Number);

    if (end < start || end - start >= MAX_RANGE_LENGTH) {
      return null;
    }

    for (let number = start; number <= end; number += 1) {
      numbers.add(number);
    }
  }

  return [...numbers].toSorted((a, b) => a - b);
}

/** Writes episodes the way they're typed: `5`, `22-23`, or `1, 3` */
export function formatEpisodeNumbers(numbers: number[]) {
  const runs: [number, number][] = [];

  for (const number of numbers.toSorted((a, b) => a - b)) {
    const lastRun = runs.at(-1);

    if (lastRun && number === lastRun[1] + 1) {
      lastRun[1] = number;
    } else {
      runs.push([number, number]);
    }
  }

  return runs
    .map(([start, end]) =>
      start === end
        ? start.toString()
        : `${start.toString()}-${end.toString()}`,
    )
    .join(", ");
}

/** An episode's place in its show, like `S02E07` */
export function formatEpisodePosition(
  seasonNumber: number,
  episodeNumber: number,
) {
  return `S${seasonNumber.toString().padStart(2, "0")}E${episodeNumber.toString().padStart(2, "0")}`;
}
