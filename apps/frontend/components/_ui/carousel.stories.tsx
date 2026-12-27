import { Activity, useRef, useState } from "react";
import { expect, userEvent, waitFor } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { Button } from "#components/_ui/button.tsx";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "#components/_ui/carousel.tsx";
import { PageReturnProvider } from "#components/providers/page-return/page-return-provider.tsx";

import type { PropsWithChildren } from "react";

/** A page that the viewer can leave, which Next.js hides until they're back on it */
function PageToLeave({ children }: PropsWithChildren) {
  const [isOpen, setIsOpen] = useState(true);
  const isReturning = useRef(false);

  return (
    <>
      <Button
        onClick={() => {
          setIsOpen(false);
        }}
      >
        Leave
      </Button>
      <Button
        onClick={() => {
          isReturning.current = true;
          setIsOpen(true);
        }}
      >
        Go back
      </Button>
      <Button
        onClick={() => {
          isReturning.current = false;
          setIsOpen(true);
        }}
      >
        Follow a link
      </Button>
      <PageReturnProvider isReturning={isReturning}>
        <Activity mode={isOpen ? "visible" : "hidden"}>{children}</Activity>
      </PageReturnProvider>
    </>
  );
}

/**
 * A carousel with motion and swipe built using Embla.
 */
const meta = preview.meta({
  title: "ui/Carousel",
  component: Carousel,
  tags: ["autodocs"],
  argTypes: {},
  args: {
    className: "w-full max-w-xs",
  },
  render: (args) => (
    <Carousel {...args}>
      <CarouselContent>
        {Array.from({ length: 5 }).map((_, index) => (
          <CarouselItem key={index}>
            <div className="flex aspect-square items-center justify-center rounded border bg-card p-6">
              <span className="font-semibold text-4xl">{index + 1}</span>
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  ),
});

/**
 * The default form of the carousel.
 */
export const Default = meta.story({});

/**
 * Use the `basis` utility class to change the size of the carousel.
 */
export const Size = meta.story({
  render: (args) => (
    <Carousel {...args} className="mx-12 w-full max-w-xs">
      <CarouselContent>
        {Array.from({ length: 5 }).map((_, index) => (
          <CarouselItem key={index} className="basis-1/3">
            <div className="flex aspect-square items-center justify-center rounded border bg-card p-6">
              <span className="font-semibold text-4xl">{index + 1}</span>
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  ),
  args: {
    className: "mx-12 w-full max-w-xs",
  },
});

Default.test(
  "When clicking the next/previous buttons, it navigates through the slides",
  async ({ canvas, step }) => {
    const slides = await canvas.findAllByRole("group");

    await expect(slides).toHaveLength(5);

    const nextBtn = await canvas.findByRole("button", { name: /next/iu });
    const prevBtn = await canvas.findByRole("button", {
      name: /previous/iu,
    });

    await step("navigate to the last slide", async () => {
      for (let i = 0; i < slides.length - 1; i++) {
        await userEvent.click(nextBtn);
      }
    });

    await step("navigate back to the first slide", async () => {
      for (let i = slides.length - 1; i > 0; i--) {
        await userEvent.click(prevBtn);
      }
    });
  },
);

export const OnAPageToLeave = Default.extend({
  decorators: [
    (Story) => (
      <PageToLeave>
        <Story />
      </PageToLeave>
    ),
  ],
});

OnAPageToLeave.test(
  "Is where it was after going back to the page, and at its start after a link to it",
  async ({ canvas }) => {
    const click = async (name: string) => {
      await userEvent.click(canvas.getByRole("button", { name }));
    };
    /** How far into the row a slide is */
    const getOffset = (name: string) => {
      const slide = canvas.getByText(name).closest("[data-slot=carousel-item]");
      const row = slide?.closest("[data-slot=carousel-content]");

      expect.assert(slide && row);

      return (
        slide.getBoundingClientRect().left - row.getBoundingClientRect().left
      );
    };
    const start = getOffset("1");
    const waitForSlide = async (name: string) =>
      waitFor(async () => {
        // To within 5 pixels, as Embla rounds them
        await expect(getOffset(name)).toBeCloseTo(start, -1);
      });

    await click("Next slide");
    await click("Next slide");
    await waitForSlide("3");

    await click("Leave");
    await click("Go back");
    await waitForSlide("3");

    await click("Leave");
    await click("Follow a link");
    await waitForSlide("1");
  },
);
