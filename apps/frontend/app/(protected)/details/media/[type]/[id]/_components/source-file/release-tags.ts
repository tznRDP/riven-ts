const codecNames: Partial<Record<string, string>> = {
  av1: "AV1",
  avc: "AVC",
  h264: "AVC",
  h265: "HEVC",
  hevc: "HEVC",
  x264: "AVC",
  x265: "HEVC",
};

const providerNames: Partial<Record<string, string>> = {
  alldebrid: "AllDebrid",
  debridlink: "Debrid-Link",
  easydebrid: "EasyDebrid",
  offcloud: "Offcloud",
  pikpak: "PikPak",
  premiumize: "Premiumize",
  realdebrid: "Real-Debrid",
  torbox: "TorBox",
};

const text = (value: unknown) =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const list = (value: unknown) =>
  Array.isArray(value)
    ? value.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      )
    : [];

/**
 * Short tags for a release, from riven's parse of its name: resolution,
 * quality, codec, bit depth, HDR, and audio with its channels.
 */
export function releaseTags(parsedData: Record<string, unknown> | undefined) {
  if (!parsedData) {
    return [];
  }

  const resolution = text(parsedData["resolution"]);
  const codec = text(parsedData["codec"]);
  const audio = [
    ...list(parsedData["audio"]),
    ...list(parsedData["channels"]).slice(0, 1),
  ].join(" ");

  return [
    resolution === "unknown" ? undefined : resolution,
    text(parsedData["quality"]),
    codec && (codecNames[codec.toLowerCase()] ?? codec.toUpperCase()),
    text(parsedData["bitDepth"])?.replace(/bit$/u, "-bit"),
    ...list(parsedData["hdr"]),
    audio || undefined,
  ].filter((tag) => tag !== undefined);
}

/** The release group from riven's parse of the release's name, if it has one. */
export function releaseGroup(parsedData: Record<string, unknown> | undefined) {
  return text(parsedData?.["group"]);
}

/** The release's full name, as its torrent is called. */
export function releaseName(parsedData: Record<string, unknown> | undefined) {
  return text(parsedData?.["rawTitle"]);
}

/** How a debrid service is usually written, e.g. `TorBox` for `torbox`. */
export function providerName(provider: string) {
  return providerNames[provider.toLowerCase()] ?? provider;
}
