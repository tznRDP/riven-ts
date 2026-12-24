import { cn } from "cn";
import Image from "next/image";

import { fly } from "#components/_animations/fly.ts";
import { ItemGrid } from "#components/item-grid/item-grid.tsx";
import { ListItem } from "#components/list-item/list-item.tsx";
import { BackdropBackground } from "#components/media/backdrop-background/backdrop-background.tsx";
import { HeroBanner } from "#components/media/hero-banner/hero-banner.tsx";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";
import { PortraitCard } from "#components/portrait-card/portrait-card.tsx";
import { MediaItemStatesProvider } from "#components/providers/media-item-states/media-item-states-provider.tsx";

import { RequestCollectionAction } from "./_components/request-collection/request-collection-action.tsx";

import type { GetCollectionQuery } from "./_queries/get-collection.query.typegen.ts";

interface CollectionPageProps {
  data: GetCollectionQuery["tmdbCollection"];
}

/**
 * A TMDB collection, like a trilogy: its name and overview, a button to request
 * all of it, and its movies oldest first, each marked with its state in the
 * library.
 */
export function CollectionPage({ data }: CollectionPageProps) {
  const count = data.movies.length;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      {data.backdropUrl && (
        <BackdropBackground
          image={
            <Image
              alt=""
              className="
                size-full object-cover opacity-30 blur-3xl transition-opacity
                duration-1000 ease-[easeOutCubic]
                starting:opacity-0
              "
              src={data.backdropUrl}
              loading="lazy"
              fill
            />
          }
        />
      )}

      <div className="z-10 mx-auto flex size-full max-w-600 flex-col">
        <HeroBanner backdropUrl={data.backdropUrl} logo={null} trailer={null} />
        <MediaItemStatesProvider items={data.movies}>
          <div
            className="
              px-8 pb-24
              md:px-20
              lg:px-24
            "
          >
            <div
              className="
                grid grid-cols-1 gap-4
                lg:grid-cols-[auto_1fr] lg:gap-6
              "
            >
              <div
                className={cn(
                  `
                    hidden delay-50 animation-duration-400
                    lg:block
                  `,
                  fly,
                )}
              >
                <PortraitCard
                  title={data.name}
                  image={data.posterUrl ?? null}
                  className="
                    group w-48 rounded-xl shadow-2xl
                    lg:w-64
                  "
                  showContent={false}
                />
              </div>
              <div className="flex flex-col gap-5">
                <h1
                  className={cn(
                    `
                      text-3xl font-black tracking-tight text-foreground
                      drop-shadow-md delay-100 animation-duration-400
                      sm:text-4xl
                      lg:text-5xl
                    `,
                    fly,
                  )}
                >
                  {data.name}
                </h1>
                <div
                  className={cn(
                    `
                      flex flex-wrap items-center gap-2 delay-150
                      animation-duration-400
                      empty:hidden
                    `,
                    fly,
                  )}
                >
                  <RequestCollectionAction
                    name={data.name}
                    movies={data.movies}
                  />
                </div>
                <p
                  className={cn(
                    `
                      text-sm text-muted-foreground delay-200
                      animation-duration-400
                    `,
                    fly,
                  )}
                >
                  {count === 1 ? "1 movie" : `${count.toString()} movies`}
                </p>
                {data.overview && (
                  <p
                    className={cn(
                      `
                        max-w-4xl text-base/relaxed text-muted-foreground
                        delay-300 animation-duration-400
                      `,
                      fly,
                    )}
                  >
                    {data.overview}
                  </p>
                )}
              </div>
            </div>
            <section
              aria-label="Movies"
              className="
                mt-8
                md:mt-12
              "
            >
              <SectionHeading title="Movies" />
              <ItemGrid>
                {data.movies.map((movie, index) => (
                  <div
                    key={movie.id}
                    className={cn(
                      "aspect-2/3 w-full animation-duration-700",
                      fly,
                    )}
                    style={{ animationDelay: `${(index * 30).toString()}ms` }}
                  >
                    <ListItem
                      mediaItem={movie}
                      href={`/details/media/${movie.type}/${movie.id}`}
                    />
                  </div>
                ))}
              </ItemGrid>
            </section>
          </div>
        </MediaItemStatesProvider>
      </div>
    </div>
  );
}
