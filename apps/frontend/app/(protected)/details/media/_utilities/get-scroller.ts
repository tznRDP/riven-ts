/** The element that an element scrolls in: the page scrolls in its shell, rather than in the window. */
export function getScroller(element: Element): HTMLElement {
  const parent = element.parentElement;

  if (!parent) {
    return document.documentElement;
  }

  return ["auto", "scroll"].includes(getComputedStyle(parent).overflowY)
    ? parent
    : getScroller(parent);
}
