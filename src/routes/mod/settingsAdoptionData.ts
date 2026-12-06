import {
  SettingsAdoptionDevice,
  SettingsAdoptionOrientation,
  SettingsAdoptionRow
} from 'interface/API/ModPageAPI';
import { AdoptionFeature } from './settingsAdoptionFeatures';

// Turns the report's daily rows into shares for the moderator Settings tab.
// Every snapshot carries every setting the player can see, so a setting's
// rows add up to the number of snapshots that could show it: the share of
// "uses it" is its rows over all of the setting's rows.

export type DeviceFilter = 'all' | SettingsAdoptionDevice;
export type OrientationFilter = 'all' | SettingsAdoptionOrientation;

export interface Usage {
  /** Snapshots with a value that means "uses it". */
  using: number;
  /** All snapshots that reported this setting. */
  total: number;
}

export type DailyPoint = {
  day: string;
} & Record<string, number | string | null>;

const DAY_MS = 86400000;

export const shareOf = (usage: Usage): number | null =>
  usage.total > 0 ? usage.using / usage.total : null;

export const filterRows = (
  rows: SettingsAdoptionRow[],
  device: DeviceFilter,
  orientation: OrientationFilter
): SettingsAdoptionRow[] =>
  rows.filter(
    (row) =>
      (device === 'all' || row.device === device) &&
      (orientation === 'all' || row.orientation === orientation)
  );

/** Usage of each feature over the whole period, keyed by setting. */
export const periodUsage = (
  rows: SettingsAdoptionRow[],
  features: AdoptionFeature[]
): Map<string, Usage> => {
  const usage = new Map<string, Usage>();
  features.forEach((feature) => {
    const featureUsage: Usage = { using: 0, total: 0 };
    rows.forEach((row) => {
      if (row.setting !== feature.key) return;
      featureUsage.total += row.browsers;
      if (feature.using.includes(row.value)) {
        featureUsage.using += row.browsers;
      }
    });
    usage.set(feature.key, featureUsage);
  });
  return usage;
};

/** Every UTC day of the period, oldest first, e.g. ["2026-11-29", …]. */
export const periodDays = (since: string, days: number): string[] => {
  const start = Date.parse(`${since}T00:00:00Z`);
  if (!Number.isFinite(start)) return [];
  return Array.from({ length: days }, (_, index) =>
    new Date(start + index * DAY_MS).toISOString().slice(0, 10)
  );
};

/**
 * One point per day for the chart. `<key>` holds the share in percent, or
 * null on a day with no snapshots for that feature (drawn as a gap, not 0);
 * `<key>_n` holds the number of snapshots behind it, `<key>_u` how many use it.
 */
export const dailyPoints = (
  rows: SettingsAdoptionRow[],
  features: AdoptionFeature[],
  days: string[]
): DailyPoint[] => {
  const byDay = new Map<string, SettingsAdoptionRow[]>();
  rows.forEach((row) => {
    const dayRows = byDay.get(row.day);
    if (dayRows) dayRows.push(row);
    else byDay.set(row.day, [row]);
  });
  return days.map((day) => {
    const usage = periodUsage(byDay.get(day) ?? [], features);
    const point: DailyPoint = { day };
    features.forEach((feature) => {
      const featureUsage = usage.get(feature.key) ?? { using: 0, total: 0 };
      const share = shareOf(featureUsage);
      point[feature.key] = share === null ? null : share * 100;
      point[`${feature.key}_n`] = featureUsage.total;
      point[`${feature.key}_u`] = featureUsage.using;
    });
    return point;
  });
};

// No visibility rule hides it, so every snapshot carries it.
export const PLAYERS_KEY = 'classicHand';

const PLAYER_GROUPS: Array<{
  device: SettingsAdoptionDevice;
  orientation: SettingsAdoptionOrientation;
}> = (['phone', 'tablet', 'desktop'] as const).flatMap((device) =>
  (['portrait', 'landscape'] as const).map((orientation) => ({
    device,
    orientation
  }))
);

export interface DevicePlayers {
  device: SettingsAdoptionDevice;
  orientation: SettingsAdoptionOrientation;
  average: number;
  peak: number;
}

// The average leaves out today (still in progress) when the period is longer.
export const dailyPlayers = (
  rows: SettingsAdoptionRow[],
  days: string[]
): { groups: DevicePlayers[]; average: number; peak: number } => {
  const perDay = new Map<string, number[]>();
  rows.forEach((row) => {
    if (row.setting !== PLAYERS_KEY) return;
    const index = PLAYER_GROUPS.findIndex(
      (group) =>
        group.device === row.device && group.orientation === row.orientation
    );
    if (index < 0) return;
    let counts = perDay.get(row.day);
    if (!counts) {
      counts = PLAYER_GROUPS.map(() => 0);
      perDay.set(row.day, counts);
    }
    counts[index] += row.browsers;
  });
  const countsOf = (list: string[]) =>
    list.flatMap((day) => {
      const counts = perDay.get(day);
      return counts ? [counts] : [];
    });
  const sumOf = (values: number[]) =>
    values.reduce((sum, count) => sum + count, 0);
  const dayCounts = countsOf(days);
  const averageCounts = countsOf(days.length > 1 ? days.slice(0, -1) : days);
  const activeDays = averageCounts.filter((counts) =>
    counts.some((count) => count > 0)
  ).length;
  const averageOf = (values: number[]) =>
    activeDays > 0 ? sumOf(values) / activeDays : 0;
  return {
    groups: PLAYER_GROUPS.map((group, index) => ({
      ...group,
      average: averageOf(averageCounts.map((counts) => counts[index])),
      peak: Math.max(0, ...dayCounts.map((counts) => counts[index]))
    })),
    average: averageOf(averageCounts.map(sumOf)),
    peak: Math.max(0, ...dayCounts.map(sumOf))
  };
};

export interface ValueCount {
  value: string;
  count: number;
}

export const settingValues = (
  rows: SettingsAdoptionRow[],
  key: string
): { total: number; values: ValueCount[] } => {
  const counts = new Map<string, number>();
  let total = 0;
  rows.forEach((row) => {
    if (row.setting !== key) return;
    counts.set(row.value, (counts.get(row.value) ?? 0) + row.browsers);
    total += row.browsers;
  });
  const values = Array.from(counts, ([value, count]) => ({ value, count }));
  values.sort(
    (a, b) =>
      b.count - a.count || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0)
  );
  return { total, values };
};

// Rounding alone would show a share of 0.3% as "0%" and 99.7% as "100%", which
// read as "nobody" and "everyone" while the snapshot count says otherwise.
export const formatShare = (share: number | null): string => {
  if (share === null) return '-';
  if (share > 0 && share < 0.005) return '<1%';
  if (share < 1 && share >= 0.995) return '>99%';
  return `${Math.round(share * 100)}%`;
};
