import { act, fireEvent, renderHook } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";

import { useIsAttended } from "./use-is-attended.ts";

/** A section with a button in it, on the page for this test only. */
const renderSection = () => {
  const section = document.createElement("section");
  const button = document.createElement("button");

  section.append(button);
  document.body.append(section);
  onTestFinished(() => {
    section.remove();
  });

  return { section, button };
};

it("is attended with the mouse over it", () => {
  const { section } = renderSection();
  const { result } = renderHook(() => useIsAttended({ current: section }));

  expect(result.current).toBe(false);

  fireEvent.mouseEnter(section);

  expect(result.current).toBe(true);

  fireEvent.mouseLeave(section);

  expect(result.current).toBe(false);
});

it.for([
  ["the keyboard", true],
  ["a click", false],
] as const)(
  "with something in it focused by %s, it's attended: %s",
  ([, isFocusVisible]) => {
    const { section, button } = renderSection();
    const { result } = renderHook(() => useIsAttended({ current: section }));

    // The only selector it asks about, which jsdom doesn't know
    vi.spyOn(button, "matches").mockReturnValue(isFocusVisible);

    act(() => {
      button.focus();
    });

    expect(result.current).toBe(isFocusVisible);

    act(() => {
      button.blur();
    });

    expect(result.current).toBe(false);
  },
);
