/** Whether the viewer asked their system for less movement on screen. Only for the browser. */
export const prefersReducedMotion = () =>
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
