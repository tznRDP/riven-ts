import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "#components/_ui/carousel.tsx";
import { Skeleton } from "#components/_ui/skeleton.tsx";

import { GenreCard } from "./genre-card.tsx";

import type { GenreCardProps } from "./genre-card.tsx";

const cardWidth = "w-48 md:w-56 lg:w-64";

/** Horizontally scrollable carousel of genres, like `ListCarousel` for posters. */
export function GenreCarousel({ genres }: { genres: GenreCardProps[] }) {
  return (
    <Carousel
      opts={{
        dragFree: true,
        slidesToScroll: "auto",
      }}
      className="mt-0"
    >
      <CarouselContent className="-ml-3">
        {genres.map((genre) => (
          <CarouselItem key={genre.name} className="basis-auto pl-3">
            <div className={cardWidth}>
              <GenreCard {...genre} />
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious type="button" />
      <CarouselNext type="button" />
    </Carousel>
  );
}

/** Loading placeholder matching the `GenreCarousel` layout. */
export function GenreCarouselSkeleton() {
  return (
    <div className="flex gap-3 overflow-x-clip">
      {Array.from({ length: 6 }, (_, i) => i).map((i) => (
        <div
          key={i}
          className={`
            flex-none
            ${cardWidth}
          `}
        >
          <Skeleton className="aspect-video w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}
