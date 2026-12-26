/** A size in GiB, to one decimal, as riven rounds the sizes it gives in gigabytes. */
export const toGibibytes = (bytes: number) =>
  Number((bytes / 1024 ** 3).toFixed(1));
