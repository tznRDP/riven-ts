const debridServiceNames: Partial<Record<string, string>> = {
  alldebrid: "AllDebrid",
  debridlink: "Debrid-Link",
  easydebrid: "EasyDebrid",
  offcloud: "Offcloud",
  pikpak: "PikPak",
  premiumize: "Premiumize",
  realdebrid: "Real-Debrid",
  torbox: "TorBox",
};

/**
 * How a debrid service writes its own name, e.g. `TorBox` for `torbox`. A
 * service that isn't known keeps the name it was given.
 */
export function getDebridServiceName(provider: string) {
  return debridServiceNames[provider.toLowerCase()] ?? provider;
}
