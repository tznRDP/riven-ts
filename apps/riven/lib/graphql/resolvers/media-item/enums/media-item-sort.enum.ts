import { registerEnumType } from "type-graphql";

import { MediaItemSort } from "#database/services/media-item/media-item-sort.ts";

export { MediaItemSort } from "#database/services/media-item/media-item-sort.ts";

registerEnumType(MediaItemSort.enum, {
  name: "MediaItemSort",
  description: "The order to list media items in.",
  valuesConfig: {
    title: { description: "By title, A to Z." },
    recently_added: { description: "Added to the library last, first." },
    release_date: {
      description:
        "Released last, first. Those without a release date come at the end.",
    },
  },
});
