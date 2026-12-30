import { notFound } from "next/navigation";

import { getClient } from "#lib/graphql/client.ts";

import { fetchDiscoverPage } from "../../../_actions/fetch-discover-page.ts";
import { ListPage } from "../../../_components/list-page.tsx";
import { findListMediaType } from "../../../_utilities/list-media-types.ts";
import { GET_TMDB_GENRE_NAMES } from "./_queries/get-tmdb-genre-names.query.ts";

async function getGenre(
  params: PageProps<"/lists/genres/[type]/[genreId]">["params"],
) {
  const { type: typeSegment, genreId } = await params;
  const mediaType = findListMediaType(typeSegment);

  if (!mediaType) {
    return null;
  }

  const { type, label } = mediaType;
  const { data } = await getClient().query({
    query: GET_TMDB_GENRE_NAMES,
    variables: { type },
  });
  const genre = data?.tmdbGenres.find(({ id }) => id === genreId);

  return genre
    ? { genreId, type, label, title: `${genre.name} ${label}` }
    : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/lists/genres/[type]/[genreId]">) {
  const genre = await getGenre(params);

  return genre ? { title: genre.title } : {};
}

/** Infinite-scrolling list of the movies or shows in a genre. */
export default async function GenrePage({
  params,
}: PageProps<"/lists/genres/[type]/[genreId]">) {
  const genre = await getGenre(params);

  if (!genre) {
    notFound();
  }

  const { genreId, type, label, title } = genre;
  const fetchPage = fetchDiscoverPage.bind(null, {
    [type]: { genreIds: [genreId] },
  });

  return (
    <ListPage
      title={title}
      initialData={await fetchPage(1)}
      fetchPage={fetchPage}
      emptyMessage={`No ${label.toLowerCase()} found`}
    />
  );
}
