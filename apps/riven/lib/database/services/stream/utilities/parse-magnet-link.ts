import assert from "node:assert";

export interface MagnetLink {
  /** The release's info hash, in lowercase hex */
  infoHash: string;
  /** The release's name, if the link has one */
  name: string | null;
}

const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Turns a 32-character base32 info hash, as some magnet links have, into hex */
function base32ToHex(value: string) {
  let bits = "";

  for (const character of value.toUpperCase()) {
    const index = base32Alphabet.indexOf(character);

    assert.ok(index !== -1, `${value} isn't a valid base32 info hash`);

    bits += index.toString(2).padStart(5, "0");
  }

  return (bits.match(/.{4}/gu) ?? [])
    .map((nibble) => Number.parseInt(nibble, 2).toString(16))
    .join("");
}

/**
 * Reads a release's info hash, and its name if it has one, from a magnet link.
 * A bare info hash works too.
 *
 * @throws {AssertionError} If the input is neither
 */
export function parseMagnetLink(input: string): MagnetLink {
  const value = input.trim();

  if (/^[\da-f]{40}$/iu.test(value)) {
    return { infoHash: value.toLowerCase(), name: null };
  }

  assert.ok(
    value.toLowerCase().startsWith("magnet:?"),
    "Paste a magnet link (magnet:?xt=urn:btih:...) or a 40-character info hash",
  );

  const parameters = new URLSearchParams(value.slice("magnet:?".length));
  const hash = parameters
    .getAll("xt")
    .map(
      (topic) => /^urn:btih:(?<hash>[\da-z]+)$/iu.exec(topic)?.groups?.["hash"],
    )
    .find((match) => match !== undefined);

  assert.ok(hash, "The magnet link doesn't have a BitTorrent info hash");
  assert.ok(
    hash.length === 40 || hash.length === 32,
    `${hash} isn't a valid info hash`,
  );

  const infoHash = (
    hash.length === 32 ? base32ToHex(hash) : hash
  ).toLowerCase();

  assert.ok(/^[\da-f]{40}$/u.test(infoHash), `${hash} isn't a valid info hash`);

  const name = parameters.get("dn")?.trim() ?? "";

  return { infoHash, name: name.length > 0 ? name : null };
}
