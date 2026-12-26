import { travel } from "#app/(protected)/details/media/_utilities/travel.ts";

/** The parts of a source file on its right side */
const rightParts = new Set(["size", "meta"]);

/** The parts that only say where the others go */
const boxes = new Set(["line", "source"]);

/**
 * One of the parts of an episode (`data-part`) that travel when an episode
 * opens or closes, like its title: where it is on the screen, and how it looks.
 */
interface Part {
  element: HTMLElement;
  /**
   * What it is. The words on a closed episode's line are named like those of
   * the open one's source file, as they become them.
   */
  name: string;
  /** Whether it belongs to the open episode's source file. */
  isSource: boolean;
  isShown: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
  /** How large its letters show, which is what makes it grow or shrink. */
  letters: number;
  opacity: number;
  colours: { color: string; backgroundColor: string; borderColor: string };
}

type Parts = ReadonlyMap<string, Part>;

/** Where the parts of each episode near the screen are. */
export type EpisodePositions = ReadonlyMap<HTMLElement, Parts>;

function toPart(element: HTMLElement, isWide: boolean): Part {
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const { part = "" } = element.dataset;
  // The line and the source file only meet on a page that's wide enough for them to share a row
  const isApart =
    !isWide && !boxes.has(part) && element.closest("[data-part=line]") !== null;

  return {
    element,
    name: isApart ? `line-${part}` : part,
    isSource: element.closest("[data-part=source]") !== null,
    isShown: style.visibility !== "hidden",
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    letters:
      Number(style.fontSize.replace("px", "")) *
      new DOMMatrixReadOnly(style.transform).a,
    opacity: Number(style.opacity),
    colours: {
      color: style.color,
      backgroundColor: style.backgroundColor,
      borderColor: style.borderTopColor,
    },
  };
}

function getParts(episode: HTMLElement) {
  const isWide =
    getComputedStyle(episode).getPropertyValue("--is-wide") === "1";

  return [...episode.querySelectorAll<HTMLElement>("[data-part]")]
    .map((element) => toPart(element, isWide))
    .filter(({ width }) => width > 0);
}

const getShownParts = (parts: Part[]): Parts =>
  new Map(
    parts.filter(({ isShown }) => isShown).map((part) => [part.name, part]),
  );

/** Finds where everything is now, in the episodes on or near the screen. */
export function getEpisodePositions(list: HTMLElement): EpisodePositions {
  const reach = globalThis.innerHeight;

  return new Map(
    [...list.querySelectorAll<HTMLElement>("[data-episode]")]
      .filter((episode) => {
        const { bottom, top } = episode.getBoundingClientRect();

        return bottom > -reach && top < 2 * reach;
      })
      .map((episode) => [episode, getShownParts(getParts(episode))]),
  );
}

/**
 * Where a part that only shows in an open episode is while the episode is
 * closed: folded into the line with what file it has, or into the text the
 * part comes after.
 */
function getFoldedPosition(part: Part, open: Parts, closed: Parts) {
  const line = closed.get("line");
  const source = open.get("source");
  const label = open.get("label");

  if (part.isSource && closed.has("size") && line && source && label) {
    const scale = part.name === "rule" ? 1 : line.letters / part.letters;

    return {
      scale,
      left: rightParts.has(part.name)
        ? line.left +
          line.width -
          (source.left + source.width - part.left) * scale
        : line.left + (part.left - label.left) * scale,
      top: line.top + (line.height - part.height * scale) / 2,
    };
  }

  const name =
    part.element.closest<HTMLElement>("[data-after]")?.dataset["after"];
  const openText = name && open.get(name);
  const closedText = name && closed.get(name);

  if (!openText || !closedText) {
    return null;
  }

  const scale = closedText.letters / openText.letters;

  return {
    scale,
    left: closedText.left + (part.left - openText.left) * scale,
    top: closedText.top + (part.top - openText.top) * scale,
  };
}

/** A keyframe that puts a part somewhere else than its place, at another size. */
const place = (left: number, top: number, scale: number) => ({
  transform: `translate(${left.toString()}px, ${top.toString()}px) scale(${scale.toString()})`,
  transformOrigin: "0 0",
});

const inPlace = place(0, 0, 1);

/** A part that shows both before and after goes from one place to the other. */
function movePart(from: Part, to: Part) {
  const { element } = to;
  const left = from.left - to.left;
  const top = from.top - to.top;
  const scale = from.letters / to.letters;
  const animations: Animation[] = [];

  // A picture isn't stretched to its new size, so it's cut to it on the way
  if (from.width !== to.width && to.name === "picture") {
    animations.push(
      element.animate(
        [
          {
            left: `${left.toString()}px`,
            top: `${top.toString()}px`,
            width: `${from.width.toString()}px`,
            height: `${from.height.toString()}px`,
          },
          {
            left: "0px",
            top: "0px",
            width: `${to.width.toString()}px`,
            height: `${to.height.toString()}px`,
          },
        ],
        travel,
      ),
    );
  } else if (
    Math.abs(left) + Math.abs(top) >= 1 ||
    Math.abs(scale - 1) > 0.01
  ) {
    animations.push(
      element.animate([place(left, top, scale), inPlace], travel),
    );
  }

  // A word on the line turns into a tag of the source file, and back
  if (
    from.element !== element &&
    (from.colours.color !== to.colours.color ||
      from.colours.borderColor !== to.colours.borderColor)
  ) {
    animations.push(element.animate([from.colours, to.colours], travel));
  }

  if (from.opacity < 1) {
    animations.push(
      element.animate([{ opacity: from.opacity }, { opacity: 1 }], {
        duration: 200,
      }),
    );
  }

  return animations;
}

/** A part of an open episode unfolds from the closed one, along with the rest. */
function unfoldPart(part: Part, open: Parts, closed: Parts) {
  const { element } = part;
  const folded = getFoldedPosition(part, open, closed);
  const fadeIn = (duration: number, delay: number) =>
    element.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration,
      delay,
      fill: "backwards",
    });

  // Something without a place in the closed episode shows once there's room for it
  if (!folded) {
    return [fadeIn(240, 220)];
  }

  return [
    element.animate(
      [
        place(folded.left - part.left, folded.top - part.top, folded.scale),
        inPlace,
      ],
      travel,
    ),
    fadeIn(190, part.isSource ? 80 : 40),
  ];
}

/** A part of an open episode folds up again: hidden already, but shown on its way. */
function foldPart(from: Part, hidden: Part, open: Parts, closed: Parts) {
  const { element } = hidden;
  const scale = from.letters / hidden.letters;
  const to = getFoldedPosition(from, open, closed) ?? {
    left: from.left,
    top: from.top,
    scale: 1,
  };
  const shown = {
    visibility: "visible",
    width: `${(from.width / scale).toString()}px`,
  };

  return [
    element.animate(
      [
        {
          ...shown,
          ...place(from.left - hidden.left, from.top - hidden.top, scale),
        },
        {
          ...shown,
          ...place(
            to.left - hidden.left,
            to.top - hidden.top,
            scale * to.scale,
          ),
        },
      ],
      travel,
    ),
    element.animate([{ opacity: from.opacity }, { opacity: 0 }], {
      duration: from.isSource ? 70 : 90,
    }),
  ];
}

/**
 * Lets everything in the episodes travel from where it was to where it is now
 * that an episode has opened or closed, all in the same move.
 *
 * @param before Where everything was, maybe still on its way from the last time
 * @param running The animations from the last time, which this replaces
 * @returns The animations it started
 */
export function moveEpisodes(before: EpisodePositions, running: Animation[]) {
  for (const animation of running) {
    animation.cancel();
  }

  // Everything is measured first, as measuring between animations is slow
  return [...before]
    .filter(([episode]) => episode.isConnected)
    .map(([episode, shownBefore]) => {
      const parts = getParts(episode);

      return { parts, shownBefore, shownAfter: getShownParts(parts) };
    })
    .flatMap(({ parts, shownBefore, shownAfter }) =>
      parts
        .filter(({ name }) => !boxes.has(name))
        .flatMap((part) => {
          const from = shownBefore.get(part.name);

          if (part.isShown) {
            return from
              ? movePart(from, part)
              : unfoldPart(part, shownAfter, shownBefore);
          }

          return from && !shownAfter.has(part.name)
            ? foldPart(from, part, shownBefore, shownAfter)
            : [];
        }),
    );
}
