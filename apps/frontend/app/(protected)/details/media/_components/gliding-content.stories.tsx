import { useEffect, useEffectEvent, useRef, useState } from "react";
import { expect, waitFor } from "storybook/test";

import preview from "#.storybook/preview.tsx";
import { allowMotion } from "#.storybook/test-utils/allow-motion.ts";
import { Button } from "#components/_ui/button.tsx";

import { scrollToEpisode } from "../[type]/[id]/_components/item-seasons/_utilities/scroll-to-open.ts";
import { getScroller } from "../_utilities/get-scroller.ts";
import { GlidingContent } from "./gliding-content.tsx";

import type { ComponentProps } from "react";

interface BelowSomethingThatGrowsProps extends ComponentProps<
  typeof GlidingContent
> {
  /** How high what's above the content is. */
  tall: number;
  short: number;
  startsTall?: boolean;
  /** Called with the button at the end of what's above, once that grew or shrank. */
  onResized?: (button: Element) => void;
}

/** Something that grows and shrinks, with the content right below it */
function BelowSomethingThatGrows({
  tall,
  short,
  startsTall = false,
  onResized,
  ...props
}: BelowSomethingThatGrowsProps) {
  const [isTall, setIsTall] = useState(startsTall);
  const button = useRef<HTMLButtonElement>(null);

  const reportResize = useEffectEvent(() => {
    if (button.current && isTall !== startsTall) {
      onResized?.(button.current);
    }
  });

  useEffect(() => {
    reportResize();
  }, [isTall]);

  return (
    <div className="p-6">
      <div
        className="flex flex-col justify-end pb-4"
        style={{ height: isTall ? tall : short }}
      >
        <Button
          ref={button}
          className="self-start"
          onClick={() => {
            setIsTall(!isTall);
          }}
        >
          {isTall ? "Shrink" : "Grow"}
        </Button>
      </div>
      <GlidingContent {...props} />
    </div>
  );
}

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / GlidingContent",
  component: GlidingContent,
  render: (args) => (
    <BelowSomethingThatGrows {...args} tall={300} short={100} />
  ),
  args: {
    children: <p>What&apos;s below glides to its new place</p>,
  },
});

export const Default = meta.story();

Default.test(
  "Glides from where it was when what's above it grows",
  async ({ canvas, userEvent }) => {
    allowMotion();

    const content = canvas.getByText(/glides to its new place/u);
    const getTop = () => content.getBoundingClientRect().top;
    const start = getTop();

    await userEvent.click(canvas.getByRole("button", { name: "Grow" }));

    // It starts right where it was, before the browser draws it anywhere else
    const glide = await waitFor(() => {
      const [animation] = content.parentElement?.getAnimations() ?? [];

      expect.assert(animation);

      return animation;
    });

    glide.pause();

    glide.currentTime = 0;

    await expect(getTop()).toBeCloseTo(start, 0);

    glide.finish();

    await expect(getTop()).toBeCloseTo(start + 200, 0);
  },
);

// As when a season closes on a page that's scrolled down to it
export const OnAPageThatGetsTooShort = meta.story({
  args: {
    children: (
      <p className="h-250">What&apos;s below glides to its new place</p>
    ),
  },
  render: (args) => (
    <BelowSomethingThatGrows {...args} tall={2000} short={100} startsTall />
  ),
});

OnAPageThatGetsTooShort.test(
  "Takes the page to its new end just as slowly",
  async ({ canvas, userEvent }) => {
    allowMotion();

    const page = getScroller(canvas.getByRole("button", { name: "Shrink" }));
    const getEnd = () => page.scrollHeight - page.clientHeight;

    // The browser tells about scrolling when it draws the page again
    await new Promise((resolve) => {
      document.addEventListener("scroll", resolve, { once: true });

      page.scrollTop = getEnd();
    });

    await userEvent.click(canvas.getByRole("button", { name: "Shrink" }));

    const content = canvas.getByText(/glides to its new place/u).parentElement;
    const glides = await waitFor(() => {
      const animations = [content, content?.parentElement].flatMap(
        (element) => element?.getAnimations() ?? [],
      );

      expect.assert(animations.length === 2);

      return animations;
    });
    const { scrollTop: onItsWay } = page;

    for (const glide of glides) {
      glide.finish();
    }

    await expect(getEnd()).toBeLessThan(onItsWay);
    await expect(page.scrollTop).toBe(getEnd());
  },
);

// As when a link further down the page opens a season that's shorter
export const ScrollingToWhatOpened = OnAPageThatGetsTooShort.extend({
  render: (args) => (
    <BelowSomethingThatGrows
      {...args}
      tall={2000}
      short={100}
      startsTall
      onResized={scrollToEpisode}
    />
  ),
});

ScrollingToWhatOpened.test(
  "Lets the page go to what opened in the meantime",
  async ({ canvas, userEvent }) => {
    allowMotion();

    const button = canvas.getByRole("button", { name: "Shrink" });
    const page = getScroller(button);

    await new Promise((resolve) => {
      document.addEventListener("scroll", resolve, { once: true });

      page.scrollTop = page.scrollHeight - page.clientHeight;
    });

    await userEvent.click(button);

    await waitFor(async () => {
      await expect(button.getBoundingClientRect().top).toBeCloseTo(32, 0);
    });
  },
);
