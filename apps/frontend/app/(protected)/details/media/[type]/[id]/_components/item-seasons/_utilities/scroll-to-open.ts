import { getScroller } from "#app/(protected)/details/media/_utilities/get-scroller.ts";
import { prefersReducedMotion } from "#lib/utils/prefers-reduced-motion.ts";

/** How many episodes should fit on the screen under the show's seasons */
const enoughEpisodes = 5;

/** The room left above and below what's scrolled to, in pixels */
const seasonMargin = 32;
const episodeMargin = 24;

/** Shorter distances aren't worth moving the page for, in pixels */
const shortestScroll = 64;

/** The part of a scroller that shows: from where on the screen, and how much of it. */
const getView = (scroller: Element) => ({
  top:
    scroller === document.documentElement
      ? 0
      : scroller.getBoundingClientRect().top,
  height: scroller.clientHeight,
});

function scroll(scroller: Element, distance: number) {
  if (distance !== 0) {
    scroller.scrollBy({
      top: distance,
      behavior: prefersReducedMotion() ? "instant" : "smooth",
    });
  }
}

/**
 * How far to scroll for a season that opened, down to where the show's seasons
 * are at the top of the screen with the episodes under them. On a screen too
 * low for that it's the open season itself that goes to the top.
 */
function getSeasonDistance(view: ReturnType<typeof getView>, season: Element) {
  // The section with the posters of all of the show's seasons, which it's in
  const seasons = season.parentElement?.closest("section") ?? season;
  const episodes = season.querySelectorAll("[data-episode]");
  const last = episodes[Math.min(episodes.length, enoughEpisodes) - 1];
  const top = seasons.getBoundingClientRect().top - seasonMargin;
  const fits =
    (last ?? season).getBoundingClientRect().bottom - top <= view.height;
  const distance =
    (fits ? top : season.getBoundingClientRect().top - seasonMargin) - view.top;

  return distance >= shortestScroll ? distance : 0;
}

/**
 * How far to scroll for an episode that opened, so all of it shows, or its top
 * if it's taller than the screen.
 *
 * @param scrolled How far the page is going to scroll already
 */
function getEpisodeDistance(
  view: ReturnType<typeof getView>,
  episode: Element,
  scrolled = 0,
) {
  const box = episode.getBoundingClientRect();
  const top = box.top - view.top - scrolled - episodeMargin;
  const bottom = box.bottom - view.top - scrolled + episodeMargin;

  return Math.max(Math.min(bottom - view.height, top), 0) || Math.min(top, 0);
}

/** Scrolls down to a season that opened, and on to an episode of it that's open too. */
export function scrollToSeason(season: Element, episode?: Element | null) {
  const scroller = getScroller(season);
  const view = getView(scroller);
  const distance = getSeasonDistance(view, season);

  scroll(
    scroller,
    distance + (episode ? getEpisodeDistance(view, episode, distance) : 0),
  );
}

/** Scrolls to an episode that opened, if it doesn't show in full. */
export function scrollToEpisode(episode: Element) {
  const scroller = getScroller(episode);

  scroll(scroller, getEpisodeDistance(getView(scroller), episode));
}
