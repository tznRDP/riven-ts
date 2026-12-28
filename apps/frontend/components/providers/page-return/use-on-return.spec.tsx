import { render } from "@testing-library/react";
import { Activity } from "react";
import { expect, it, vi } from "vitest";

import { onRouterTransitionStart } from "./last-navigation.ts";
import { useOnReturn } from "./use-on-return.ts";

function Page({ onReturn }: { onReturn: () => void }) {
  useOnReturn(onReturn);

  return null;
}

const openPage = () => {
  const onReturn = vi.fn<() => void>();
  const toElement = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <Page onReturn={onReturn} />
    </Activity>
  );
  const { rerender } = render(toElement("visible"));

  return {
    onReturn,
    leaveAndReturn: () => {
      rerender(toElement("hidden"));
      rerender(toElement("visible"));
    },
  };
};

it("is called each time a kept page is shown again, but not when it opens", () => {
  onRouterTransitionStart("/library", "push");

  const { onReturn, leaveAndReturn } = openPage();

  expect(onReturn).not.toHaveBeenCalled();

  leaveAndReturn();

  expect(onReturn).toHaveBeenCalledOnce();

  leaveAndReturn();

  expect(onReturn).toHaveBeenCalledTimes(2);
});

it("is called when going back opens a page that wasn't kept", () => {
  onRouterTransitionStart("/library", "traverse");

  const { onReturn } = openPage();

  expect(onReturn).toHaveBeenCalledOnce();
});
