import type { RouterTransitionType } from "next";

const lastNavigation: { type: RouterTransitionType | null } = { type: null };

/** Next.js calls this as the viewer goes to another page, before it shows that one (see `instrumentation-client.ts`). */
export function onRouterTransitionStart(
  _url: string,
  type: RouterTransitionType,
) {
  lastNavigation.type = type;
}

/** Whether the viewer went to the page with the browser's Back or Forward button, rather than a link */
export const wentBackOrForward = () => lastNavigation.type === "traverse";
