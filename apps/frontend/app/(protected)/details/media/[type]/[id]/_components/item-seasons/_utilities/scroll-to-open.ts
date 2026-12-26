import { getScroller } from "#app/(protected)/details/media/_utilities/get-scroller.ts";
import { prefersReducedMotion } from "#lib/utils/prefers-reduced-motion.ts";

/** How many episodes should fit on the screen under the show's seasons */
const enoughEpisodes = 5;

/** The room left above and below what's scrolled to, in pixels */
const margin = 32;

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

/**
 * Scrolls once the page has been laid out with what just opened on it. A page
 * that got too short for how far down it was scrolled is put right by then
 * (see `GlidingContent`), which would stop a scroll that had started already.
 *
 * @param opened What opened
 * @param getDistance Called with the part of the page that shows by then
 */
function scrollAfterLayout(
  opened: Element,
  getDistance: (view: ReturnType<typeof getView>) => number,
) {
  const observer = new ResizeObserver(() => {
    const scroller = getScroller(opened);
    const distance = getDistance(getView(scroller));

    observer.disconnect();

    if (distance !== 0) {
      scroller.scrollBy({
        top: distance,
        behavior: prefersReducedMotion() ? "instant" : "smooth",
      });
    }
  });

  // This always calls back the first time, after the observers there were already
  observer.observe(opened);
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
  const top = seasons.getBoundingClientRect().top - margin;
  const fits =
    (last ?? season).getBoundingClientRect().bottom - top <= view.height;
  const distance =
    (fits ? top : season.getBoundingClientRect().top - margin) - view.top;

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
  const top = box.top - view.top - scrolled - margin;
  const bottom = box.bottom - view.top - scrolled + margin;

  return Math.max(Math.min(bottom - view.height, top), 0) || Math.min(top, 0);
}

/** Scrolls down to a season that opened, and on to an episode of it that's open too. */
export function scrollToSeason(season: Element, episode?: Element | null) {
  scrollAfterLayout(season, (view) => {
    const distance = getSeasonDistance(view, season);

    return (
      distance + (episode ? getEpisodeDistance(view, episode, distance) : 0)
    );
  });
}

/** Scrolls to an episode that opened, if it doesn't show in full. */
export function scrollToEpisode(episode: Element) {
  scrollAfterLayout(episode, (view) => getEpisodeDistance(view, episode));
}
