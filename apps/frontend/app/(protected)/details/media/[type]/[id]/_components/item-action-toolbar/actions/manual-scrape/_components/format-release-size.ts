const mebibyte = 1024 ** 2;
const gibibyte = 1024 ** 3;

/**
 * A release's size as the item page gives sizes: in GiB to one decimal, or in
 * MiB when it's under a GiB.
 *
 * @param bytes The size of the release's files together
 */
export function formatReleaseSize(bytes: number) {
  if (bytes < gibibyte) {
    return `${Math.max(Math.round(bytes / mebibyte), 1).toString()} MiB`;
  }

  return `${(Math.round((bytes / gibibyte) * 10) / 10).toString()} GiB`;
}
