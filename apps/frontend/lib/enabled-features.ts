const enabledFeatures = {
  calendarPage: true,
  dashboardPage: false,
  settingsPage: true,
  dangerZone: false,
  logsPage: false,
  queuesPage: true,
  notificationCentre: false,
} as const satisfies Record<string, boolean>;

export function isFeatureEnabled(
  feature: keyof typeof enabledFeatures,
): boolean {
  return enabledFeatures[feature];
}
