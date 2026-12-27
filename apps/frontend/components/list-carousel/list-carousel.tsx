import { cn } from "cn";

import { fly } from "#components/_animations/fly.ts";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "#components/_ui/carousel.tsx";
import { ListItem } from "#components/list-item/list-item.tsx";
import { MediaItemStatesProvider } from "#components/providers/media-item-states/media-item-states-provider.tsx";

import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { ComponentProps } from "react";

interface ListCarouselProps {
  items: (ComponentProps<typeof ListItem>["mediaItem"] & {
    type: TopLevelMediaItemType;
  })[];
  ignoreAnimation?: boolean;
}

/**
 * Horizontally scrollable carousel of `ListItem` posters, each marked with
 * its state when it's in the library.
 */
export function ListCarousel({ items, ignoreAnimation }: ListCarouselProps) {
  return (
    <MediaItemStatesProvider items={items}>
      <Carousel
        opts={{
          dragFree: true,
          slidesToScroll: "auto",
        }}
        className="mt-0"
      >
        <CarouselContent className="-ml-3">
          {items.map((item, i) => (
            <CarouselItem
              // A movie's and a show's ID can be the same
              key={`${item.type}:${item.id}`}
              className={cn(
                "basis-auto pl-3 animation-duration-700",
                !ignoreAnimation && fly,
              )}
              style={{ animationDelay: `${(i * 50).toString()}ms` }}
            >
              <ListItem
                mediaItem={item}
                className="
                  w-36
                  md:w-44
                  lg:w-48
                "
                href={`/details/media/${item.type}/${item.id}`}
              />
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious type="button" />
        <CarouselNext type="button" />
      </Carousel>
    </MediaItemStatesProvider>
  );
}
