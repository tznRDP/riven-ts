import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useRoomAboveKeyboard } from "./use-room-above-keyboard.ts";

const pageHeight = 800;

const getVisibleHeight = () =>
  document.documentElement.style.getPropertyValue("--visible-height");

/** A page with a search, on a screen that a keyboard can cover a part of */
const renderSearch = () => {
  const screen = Object.assign(new EventTarget(), {
    height: pageHeight,
    scale: 1,
  });
  const input = document.createElement("input");

  vi.stubGlobal("visualViewport", screen);
  vi.stubGlobal("scrollTo", vi.fn());
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(
    pageHeight,
  );
  document.body.append(input);

  const { unmount } = renderHook(() => {
    useRoomAboveKeyboard({ current: input });
  });

  return {
    input,
    unmount,
    /** Changes how much of the page is visible */
    resizeScreen: (height: number, scale = 1) => {
      Object.assign(screen, { height, scale });
      screen.dispatchEvent(new Event("resize"));
    },
  };
};

it("gives the page the height above the keyboard while searching", () => {
  const { input, resizeScreen } = renderSearch();

  input.focus();
  resizeScreen(500);

  expect(getVisibleHeight()).toBe("500px");
  expect(globalThis.scrollTo).toHaveBeenCalledWith(0, 0);

  resizeScreen(pageHeight);

  expect(getVisibleHeight()).toBe("");
});

it("keeps the page still until the keyboard is gone", () => {
  const { input, resizeScreen } = renderSearch();

  input.focus();
  resizeScreen(500);
  input.blur();

  expect(getVisibleHeight()).toBe("500px");

  resizeScreen(pageHeight);

  expect(getVisibleHeight()).toBe("");
});

it("leaves the page alone when the keyboard is for something else", () => {
  const { resizeScreen } = renderSearch();

  resizeScreen(500);

  expect(getVisibleHeight()).toBe("");
  expect(globalThis.scrollTo).not.toHaveBeenCalled();
});

it("doesn't take zooming in for a keyboard", () => {
  const { input, resizeScreen } = renderSearch();

  input.focus();
  resizeScreen(pageHeight / 2, 2);

  expect(getVisibleHeight()).toBe("");
});

it("gives the page its height back when the search goes away", () => {
  const { input, resizeScreen, unmount } = renderSearch();

  input.focus();
  resizeScreen(500);
  unmount();

  expect(getVisibleHeight()).toBe("");
});
