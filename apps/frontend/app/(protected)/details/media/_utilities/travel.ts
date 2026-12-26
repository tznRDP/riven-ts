/**
 * How everything travels when something opens or closes on a details page. All
 * of it takes as long and slows down alike, so it moves as one.
 */
export const travel = {
  duration: 560,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const satisfies KeyframeAnimationOptions;
