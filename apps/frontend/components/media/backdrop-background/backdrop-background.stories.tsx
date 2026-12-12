import Image from "next/image";
import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { BackdropBackground } from "#components/media/backdrop-background/backdrop-background.tsx";

const meta = preview.meta({
  title: "Media / BackdropBackground",
  component: BackdropBackground,
  decorators: [
    (Story) => (
      <div className="relative flex min-h-screen flex-col overflow-x-hidden">
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: "fullscreen",
  },
});

export const Zinc = meta.story({
  args: {
    image: (
      <Image
        alt="backdrop"
        className="size-full object-cover opacity-30 blur-3xl"
        src="https://image.tmdb.org/t/p/original/1CIaRYKf3zg2Xyce1CSfCMg2Vfw.jpg"
        fill
      />
    ),
  },
});

Zinc.test(
  "Lets the mouse through to the page behind it, so scrolling over it scrolls the page",
  async ({ canvas, canvasElement }) => {
    const image = await canvas.findByRole("img", { name: "backdrop" });
    const backdrop = image.parentElement;
    const { ownerDocument } = canvasElement;
    const view = ownerDocument.defaultView;

    expect.assert(view);

    const underMouse = ownerDocument.elementFromPoint(
      view.innerWidth / 2,
      view.innerHeight / 2,
    );

    await expect(underMouse).not.toBeNull();
    await expect(backdrop?.contains(underMouse)).toBe(false);
  },
);

export const Background = meta.story({
  args: {
    tone: "background",
    image: (
      <Image
        alt="backdrop"
        className="size-full object-cover opacity-30 blur-3xl"
        src="https://image.tmdb.org/t/p/original/1CIaRYKf3zg2Xyce1CSfCMg2Vfw.jpg"
        fill
      />
    ),
  },
});
