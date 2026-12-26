import { fade } from "#components/_animations/fade.ts";
import { Skeleton } from "#components/_ui/skeleton.tsx";

/** Loading placeholder for an open season, with as many episodes as it has. */
export function SeasonSkeleton({ episodeCount }: { episodeCount: number }) {
  return (
    <div className={fade}>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-64 max-w-full rounded-lg" />
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-13 w-full max-w-4xl" />
      </div>
      <ol aria-hidden className="mt-5 flex flex-col gap-1">
        {Array.from({ length: episodeCount }, (_, index) => index + 1).map(
          (number) => (
            <li
              key={number}
              data-episode={number}
              className="
                flex gap-4 py-2
                @3xl/details:gap-6
              "
            >
              <Skeleton
                className="
                  aspect-video w-32 shrink-0 rounded-xl
                  @xl/details:w-44
                "
              />
              <div className="flex min-w-0 grow flex-col gap-2 py-1">
                <Skeleton className="h-5 w-64 max-w-full" />
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-9 w-full max-w-196" />
              </div>
            </li>
          ),
        )}
      </ol>
    </div>
  );
}
