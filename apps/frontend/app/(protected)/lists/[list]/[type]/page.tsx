import { notFound } from "next/navigation";

import { fetchDiscoverPage } from "../../_actions/fetch-discover-page.ts";
import { ListPage } from "../../_components/list-page.tsx";
import { findListMediaType } from "../../_utilities/list-media-types.ts";

const lists: Partial<Record<string, { title: string; isUpcoming: boolean }>> = {
  popular: { title: "Popular", isUpcoming: false },
  upcoming: { title: "Upcoming", isUpcoming: true },
};

/** Infinite-scrolling list of popular or upcoming movies or shows. */
export default async function DiscoverListPage({
  params,
}: PageProps<"/lists/[list]/[type]">) {
  const { list: listSegment, type: typeSegment } = await params;
  const list = lists[listSegment];
  const mediaType = findListMediaType(typeSegment);

  if (!list || !mediaType) {
    notFound();
  }

  const fetchPage = fetchDiscoverPage.bind(null, {
    type: mediaType.type,
    isUpcoming: list.isUpcoming,
  });

  return (
    <ListPage
      title={`${list.title} ${mediaType.label}`}
      initialData={await fetchPage(1)}
      fetchPage={fetchPage}
      emptyMessage={`No ${mediaType.label.toLowerCase()} found`}
    />
  );
}
