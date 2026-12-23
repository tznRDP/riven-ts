import { describe, expect, it } from "vitest";

import {
  isInLatinLetters,
  selectRomanisedTitle,
} from "./select-romanised-title.ts";

const titlesIn = (country: string, titles: [title: string, type?: string][]) =>
  titles.map(([title, type = ""]) => ({ iso_3166_1: country, title, type }));

describe(selectRomanisedTitle, () => {
  it.each([
    {
      why: "TMDB doesn't say what it is",
      item: { title: "Parasite", language: "ko", originCountry: ["KR"] },
      titles: [
        ...titlesIn("CL", [["Gisaengchung"]]),
        ...titlesIn("CN", [["寄生虫"], ["上流寄生族"]]),
        ...titlesIn("KR", [["기생충"], ["Gisaengchung"]]),
        ...titlesIn("TR", [["Parazit"]]),
      ],
      expected: "Gisaengchung",
    },
    {
      why: "it's said to be romaji",
      item: { title: "Spirited Away", language: "ja", originCountry: ["JP"] },
      titles: [
        ...titlesIn("US", [["The Spiriting Away of Sen and Chihiro"]]),
        ...titlesIn("JP", [["Sen to Chihiro no Kamikakushi", "Romaji"]]),
        ...titlesIn("KR", [["Sen gwa Chihiro ui Haengbang Bulmyeong"]]),
      ],
      expected: "Sen to Chihiro no Kamikakushi",
    },
    {
      why: "several are said to be romanised, the first is",
      item: { title: "Squid Game", language: "ko", originCountry: ["KR"] },
      titles: titlesIn("KR", [
        ["Ojingeo Geim", "Revised romanization"],
        ["Ojingeo Game", "Revised romanization"],
        ["오징어 게임"],
        ["Ojing-eo geim", "romanization"],
      ]),
      expected: "Ojingeo Geim",
    },
    {
      why: "the English titles from its posters come first",
      item: { title: "Attack on Titan", language: "ja", originCountry: ["JP"] },
      titles: titlesIn("JP", [
        ["Titans"],
        ["Advancing Titans", "World-wide English working title"],
        ["Shingeki no kyojin", "Romanized title"],
      ]),
      expected: "Shingeki no kyojin",
    },
    {
      why: "it's made with another country, which has its own title for it",
      item: {
        title: "The Medium",
        language: "th",
        originCountry: ["KR", "TH"],
      },
      titles: [
        ...titlesIn("KR", [["Rangjong"]]),
        ...titlesIn("TH", [["Rang Zong"]]),
      ],
      expected: "Rang Zong",
    },
    {
      why: "TMDB's code for its language isn't the usual one",
      item: { title: "Hard Boiled", language: "cn", originCountry: ["HK"] },
      titles: titlesIn("HK", [["Laat sau san taam"]]),
      expected: "Laat sau san taam",
    },
  ])(
    "picks the one in Latin letters when $why",
    ({ item, titles, expected }) => {
      expect(selectRomanisedTitle(titles, item)).toBe(expected);
    },
  );

  it.each([
    {
      why: "it's the title itself",
      item: { title: "Andhadhun", language: "hi", originCountry: ["IN"] },
      titles: titlesIn("IN", [
        ["Andhadhun", "romanized"],
        ["The Blind Melody"],
      ]),
    },
    {
      why: "it's said to be something else",
      item: { title: "Train to Busan", language: "ko", originCountry: ["KR"] },
      titles: titlesIn("KR", [["Train To Busan", "Daum Movie"]]),
    },
    {
      why: "only other countries have one",
      item: { title: "Parasite", language: "ko", originCountry: ["KR"] },
      titles: titlesIn("CL", [["Gisaengchung"]]),
    },
    {
      why: "TMDB doesn't know where it's from",
      item: { title: "Parasite", language: null, originCountry: null },
      titles: titlesIn("KR", [["Gisaengchung"]]),
    },
    {
      why: "there are none",
      item: { title: "Parasite", language: "ko", originCountry: ["KR"] },
      titles: [],
    },
  ])("picks none when $why", ({ item, titles }) => {
    expect(selectRomanisedTitle(titles, item)).toBeNull();
  });
});

it.each([
  ["Låt den rätte komma in", true],
  ["Wò hǔ cáng lóng", true],
  ["1917", true],
  ["[REC]", true],
  ["기생충", false],
  ["進撃の巨人 ATTACK ON TITAN", false],
])("knows whether %s is in Latin letters: %s", (title, expected) => {
  expect(isInLatinLetters(title)).toBe(expected);
});
