import { cn } from "cn";
import { DateTime } from "luxon";
import Image from "next/image";
import { Fragment } from "react";

import { fly } from "#components/_animations/fly.ts";
import { BackdropBackground } from "#components/media/backdrop-background/backdrop-background.tsx";
import { HeroBanner } from "#components/media/hero-banner/hero-banner.tsx";
import { PortraitCard } from "#components/portrait-card/portrait-card.tsx";

import { lifeDates } from "./_components/life-dates.ts";
import { PersonBiography } from "./_components/person-biography.tsx";
import { toCreditItems } from "./_components/person-credit-items.ts";
import { PersonCredits } from "./_components/person-credits.tsx";
import { useRotatingBackdrop } from "./_hooks/use-rotating-backdrop.ts";

import type { FetchCreditsPage } from "./_components/person-credit-items.ts";
import type { GetPersonQuery } from "./_queries/get-person.query.typegen.ts";

interface PersonPageProps {
  data: GetPersonQuery["tmdbPerson"];
  /** Their backdrops in the order the banner shows them. Without it, best-known first. */
  backdrops?: readonly string[] | undefined;
  /** Fetches a further page of the person's credits in one role */
  fetchCreditsPage: FetchCreditsPage;
}

const linkClassName = `
  rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium
  text-foreground transition-colors
  hover:bg-white/10
`;

/**
 * A person on TMDB, like an actor or a director: who they are, and the movies
 * and shows they've worked on, newest first, each marked with its state in
 * the library. The banner goes through the backdrops of what they're best
 * known for.
 */
export function PersonPage({
  data,
  backdrops = data.backdropUrls,
  fetchCreditsPage,
}: PersonPageProps) {
  const backdropUrl = useRotatingBackdrop(backdrops);
  const { born, died } = lifeDates(
    data.birthday,
    data.deathday,
    DateTime.now(),
  );
  const facts = [data.profession, born, data.placeOfBirth, died].filter(
    (fact): fact is string => Boolean(fact),
  );

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      {backdropUrl && (
        <BackdropBackground
          image={
            <Image
              // A new image, so each backdrop fades in like the first
              key={backdropUrl}
              alt=""
              className="
                size-full object-cover opacity-30 blur-3xl transition-opacity
                duration-1000 ease-[easeOutCubic]
                starting:opacity-0
              "
              src={backdropUrl}
              loading="lazy"
              fill
            />
          }
        />
      )}

      <div className="z-10 mx-auto flex size-full max-w-600 flex-col">
        {/* The backdrops of what they're best known for, one at a time */}
        <HeroBanner backdropUrl={backdropUrl} logo={null} trailer={null} />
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
                image={data.profileUrl}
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
              {facts.length > 0 && (
                <div
                  className={cn(
                    `
                      flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm
                      text-muted-foreground delay-200 animation-duration-400
                    `,
                    fly,
                  )}
                >
                  {facts.map((fact, index) => (
                    <Fragment key={fact}>
                      <span>{fact}</span>
                      {index < facts.length - 1 && (
                        <span aria-hidden className="text-border">
                          •
                        </span>
                      )}
                    </Fragment>
                  ))}
                </div>
              )}
              {data.biography && (
                <PersonBiography
                  biography={data.biography}
                  className={cn("delay-300 animation-duration-400", fly)}
                />
              )}
              <div
                className={cn(
                  "flex flex-wrap gap-2 delay-350 animation-duration-400",
                  fly,
                )}
              >
                {data.imdbId && (
                  <a
                    href={`https://www.imdb.com/name/${data.imdbId}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClassName}
                  >
                    IMDb
                  </a>
                )}
                <a
                  href={`https://www.themoviedb.org/person/${data.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClassName}
                >
                  TMDB
                </a>
              </div>
            </div>
          </div>
          <PersonCredits
            className={cn(
              `
                mt-8 delay-400 animation-duration-400
                md:mt-12
              `,
              fly,
            )}
            credits={{
              cast: {
                count: data.castCount,
                firstPage: toCreditItems(data.cast),
              },
              crew: {
                count: data.crewCount,
                firstPage: toCreditItems(data.crew),
              },
            }}
            knownForDepartment={data.knownForDepartment}
            fetchCreditsPage={fetchCreditsPage}
          />
        </div>
      </div>
    </div>
  );
}
