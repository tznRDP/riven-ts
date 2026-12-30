import { shuffle } from "es-toolkit";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "#components/_ui/skeleton.tsx";
import { getClient, query } from "#lib/graphql/client.ts";

import { toCreditItems } from "./_components/person-credit-items.ts";
import { GET_PERSON_CREDITS } from "./_queries/get-person-credits.query.ts";
import { GET_PERSON } from "./_queries/get-person.query.ts";
import { PersonPage as PersonPageClient } from "./page.client.tsx";

import type { TmdbCreditRole } from "#app/_types/__generated__/graphql.ts";

async function fetchCreditsPage(
  id: string,
  role: TmdbCreditRole,
  page: number,
) {
  "use server";

  const { data } = await getClient().query({
    query: GET_PERSON_CREDITS,
    variables: { id, role, page },
  });

  if (!data) {
    throw new Error("Failed to load the person's credits");
  }

  return toCreditItems(data.tmdbPerson.credits);
}

async function getPerson(id: string) {
  const { data } = await query({
    query: GET_PERSON,
    // A person TMDB doesn't have comes back without data, so it 404s
    errorPolicy: "all",
    variables: { id },
  });

  return data?.tmdbPerson ?? null;
}

export async function generateMetadata({
  params,
}: PageProps<"/details/person/[id]">) {
  const { id } = await params;
  const person = await getPerson(id);

  return person ? { title: person.name } : {};
}

async function Person({
  params,
}: Pick<PageProps<"/details/person/[id]">, "params">) {
  const { id } = await params;
  const person = await getPerson(id);

  if (!person) {
    return notFound();
  }

  return (
    <PersonPageClient
      data={person}
      // A new order for every visit, so the banner doesn't always open on the same one
      backdrops={shuffle(person.backdropUrls)}
      fetchCreditsPage={fetchCreditsPage.bind(null, id)}
    />
  );
}

function PersonSkeleton() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <title>Riven</title>
      <div className="mx-auto flex w-full max-w-600 flex-col">
        <div
          className="
            px-2
            md:px-4
          "
        >
          <Skeleton
            className="
              mb-6 h-[40vh] max-h-150 min-h-87.5 rounded-3xl
              md:mb-10
            "
          />
        </div>
        <div
          className="
            grid grid-cols-1 gap-4 px-8
            md:px-20
            lg:grid-cols-[auto_1fr] lg:gap-6 lg:px-24
          "
        >
          <Skeleton
            className="
              hidden aspect-2/3 w-64 rounded-xl
              lg:block
            "
          />
          <div className="flex flex-col gap-5">
            <Skeleton
              className="
                h-10 w-2/3
                lg:h-12
              "
            />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Person route: someone on TMDB, like an actor or a director, with what
 * they've worked on.
 */
export default function PersonDetailsPage({
  params,
}: PageProps<"/details/person/[id]">) {
  return (
    <Suspense fallback={<PersonSkeleton />}>
      <Person params={params} />
    </Suspense>
  );
}
