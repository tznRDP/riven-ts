import { DateTime, Settings } from "luxon";
import { expect, it } from "vitest";

import { lifeDates } from "./life-dates.ts";

const today = DateTime.fromISO("2026-12-14T12:00:00", {
  zone: "Europe/Stockholm",
});

it.beforeEach(() => {
  const { defaultLocale } = Settings;

  Settings.defaultLocale = "en-GB";

  return () => {
    Settings.defaultLocale = defaultLocale;
  };
});

it("gives when someone was born and how old they are", () => {
  expect(lifeDates("1996-12-11T00:00:00.000Z", null, today)).toStrictEqual({
    born: "Born 11 Dec 1996 (age 30)",
    died: null,
  });
});

it("counts a year older only from their birthday on", () => {
  expect(lifeDates("1996-12-15T00:00:00.000Z", null, today).born).toBe(
    "Born 15 Dec 1996 (age 29)",
  );
  expect(lifeDates("1996-12-14T00:00:00.000Z", null, today).born).toBe(
    "Born 14 Dec 1996 (age 30)",
  );
});

it("counts by today's date where the reader is, even before it's that day in UTC", () => {
  const justAfterMidnight = DateTime.fromISO("2026-12-15T00:30:00", {
    zone: "Europe/Stockholm",
  });

  expect(
    lifeDates("1996-12-15T00:00:00.000Z", null, justAfterMidnight).born,
  ).toBe("Born 15 Dec 1996 (age 30)");
});

it("gives when someone died and how old they were then", () => {
  expect(
    lifeDates("1930-01-02T00:00:00.000Z", "2020-01-04T00:00:00.000Z", today),
  ).toStrictEqual({
    born: "Born 2 Jan 1930",
    died: "Died 4 Jan 2020 (aged 90)",
  });
});

it("leaves out what TMDB doesn't know", () => {
  expect(lifeDates(null, "2020-01-04T00:00:00.000Z", today)).toStrictEqual({
    born: null,
    died: "Died 4 Jan 2020",
  });
  expect(lifeDates(null, null, today)).toStrictEqual({
    born: null,
    died: null,
  });
});
