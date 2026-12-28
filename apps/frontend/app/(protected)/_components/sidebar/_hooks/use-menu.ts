import { useLayoutEffect, useState } from "react";

/** Whether one of the sidebar's menus is open. It closes when the page changes. */
export function useMenu(currentPath: string) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => {
    setIsOpen(false);
  };

  // The frame around the pages stays when the page changes, so it doesn't close
  // by itself when going back in the browser, or after logging out
  useLayoutEffect(() => close, [currentPath]);

  return { close, isOpen, setIsOpen };
}
