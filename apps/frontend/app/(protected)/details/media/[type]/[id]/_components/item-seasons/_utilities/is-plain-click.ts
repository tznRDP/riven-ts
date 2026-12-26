import type { MouseEvent } from "react";

/** Whether a click on a link is meant for this page, rather than to open it in a new tab or window. */
export const isPlainClick = ({
  altKey,
  ctrlKey,
  metaKey,
  shiftKey,
}: Pick<MouseEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">) =>
  !(altKey || ctrlKey || metaKey || shiftKey);
