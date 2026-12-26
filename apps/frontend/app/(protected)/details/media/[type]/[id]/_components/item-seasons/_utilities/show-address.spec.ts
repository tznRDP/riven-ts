import { expect, it } from "vitest";

import { readShowAddress, toShowAddress } from "./show-address.ts";

it.for([
  ["/details/media/show/371028", { season: null, episode: null }],
  ["/details/media/show/371028/seasons/1", { season: 1, episode: null }],
  ["/details/media/show/371028/seasons/0", { season: 0, episode: null }],
  [
    "/details/media/show/371028/seasons/2/episodes/13",
    { season: 2, episode: 13 },
  ],
] as const)("writes and reads the address %s", ([address, open]) => {
  expect(toShowAddress("371028", open)).toBe(address);
  expect(readShowAddress("371028", address)).toStrictEqual(open);
});

it.for([
  "/details/media/show/3710289",
  "/details/media/show/3710289/seasons/1",
  "/details/media/show/371028/seasons/one",
  "/details/media/show/371028/seasons/1/episodes",
  "/details/person/371028",
])("doesn't take %s for an address of the show", (address) => {
  expect(readShowAddress("371028", address)).toBeNull();
});
