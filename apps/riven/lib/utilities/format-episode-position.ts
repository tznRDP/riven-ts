/** An episode's place in its show, like `S02E07` */
export function formatEpisodePosition(
  seasonNumber: number,
  episodeNumber: number,
) {
  return `S${seasonNumber.toString().padStart(2, "0")}E${episodeNumber.toString().padStart(2, "0")}`;
}
