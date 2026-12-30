import { notFound } from "next/navigation";

import { onlyFor } from "../../_utilities/title-types.ts";
import { fetchDiscoverPage } from "../_actions/fetch-discover-page.ts";
import { fetchTrendingPage } from "../_actions/fetch-trending-page.ts";
import { ListPage } from "../_components/list-page.tsx";
import { ListToggles } from "../_components/list-toggles.tsx";
import {
  TitleListSearchParams,
  isTitleListName,
  titleLists,
  toListAddress,
} from "../_utilities/title-lists.ts";

export async function generateMetadata({ params }: PageProps<"/lists/[list]">) {
  const { list } = await params;

  return isTitleListName(list) ? { title: titleLists[list].title } : {};
}

/** Infinite-scrolling list of trending, popular or upcoming movies and shows. */
export default async function TitleListPage({
  params,
  searchParams,
}: PageProps<"/lists/[list]">) {
  const { list } = await params;

  if (!isTitleListName(list)) {
    notFound();
  }

  const selected = TitleListSearchParams.parse(await searchParams);
  const filters = { isUpcoming: list === "upcoming" };
  const fetchPage =
    list === "trending"
      ? fetchTrendingPage.bind(null, selected)
      : fetchDiscoverPage.bind(
          null,
          onlyFor(selected.type, { movie: filters, show: filters }),
        );

  return (
    <ListPage
      title={titleLists[list].title}
      actions={<ListToggles list={list} selected={selected} />}
      gridKey={toListAddress(list, selected)}
      initialData={await fetchPage(1)}
      fetchPage={fetchPage}
      emptyMessage="Nothing found"
    />
  );
}
