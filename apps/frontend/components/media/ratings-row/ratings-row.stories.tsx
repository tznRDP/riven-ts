import { preview } from "#.storybook/preview.tsx";
import { RatingsRow } from "#components/media/ratings-row/ratings-row.tsx";

const meta = preview.meta({
  title: "Media / RatingsRow",
  component: RatingsRow,
});

export const Default = meta.story({
  args: {
    loading: false,
    scores: new Map([
      [
        "Rotten Tomatoes critics",
        {
          score: "85%",
          url: "https://www.rottentomatoes.com/m/it_2017",
          logo: "rottentomatoes_certified_fresh.svg",
        },
      ],
      [
        "Rotten Tomatoes audience",
        {
          score: "84%",
          url: "https://www.rottentomatoes.com/m/it_2017",
          logo: "rottentomatoes_audience_fresh.svg",
        },
      ],
    ]),
  },
});

/** Disliked by both, whose tomato and popcorn say so */
export const Rotten = meta.story({
  args: {
    loading: false,
    scores: new Map([
      [
        "Rotten Tomatoes critics",
        {
          score: "0%",
          url: "https://www.rottentomatoes.com/m/ballistic_ecks_vs_sever",
          logo: "rottentomatoes_rotten.svg",
        },
      ],
      [
        "Rotten Tomatoes audience",
        {
          score: "20%",
          url: "https://www.rottentomatoes.com/m/ballistic_ecks_vs_sever",
          logo: "rottentomatoes_audience_rotten.svg",
        },
      ],
    ]),
  },
});

/** Beside small text, like the links of More Details */
export const Compact = Default.extend({
  args: {
    compact: true,
  },
});

export const Loading = meta.story({
  args: {
    loading: true,
    scores: new Map(),
  },
});

export const Empty = meta.story({
  args: {
    loading: false,
    scores: new Map(),
  },
});
