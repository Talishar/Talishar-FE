import { PageVisitKey } from 'features/settings/pageVisits';
import {
  PageVisitsRow,
  SettingsAdoptionDevice
} from 'interface/API/ModPageAPI';

export const PROFILE_PAGES: { key: PageVisitKey; labelKey: string }[] = [
  { key: 'profile', labelKey: 'HEADER.PROFILE' },
  { key: 'match-history', labelKey: 'HEADER.MATCH_HISTORY' },
  { key: 'replays', labelKey: 'HEADER.REPLAYS' },
  { key: 'mastery', labelKey: 'HEADER.MASTERY' },
  { key: 'decks', labelKey: 'HEADER.MY_DECKS' }
];

export const PROFILE_DEVICES: SettingsAdoptionDevice[] = [
  'phone',
  'tablet',
  'desktop'
];

export type PageMeasure = 'players' | 'visits';

export interface PageSummary {
  page: PageVisitKey;
  labelKey: string;
  playersPerDay: number;
  share: number | null;
  weeklyChange: number | null;
  dailyPlayers: number[];
}

export type DeviceDay = {
  day: string;
  weekend: boolean;
} & Record<SettingsAdoptionDevice, number>;

export type DeviceShares = Record<SettingsAdoptionDevice, number>;

export const rowsInDays = (
  rows: PageVisitsRow[],
  days: string[]
): PageVisitsRow[] => {
  const inRange = new Set(days);
  return rows.filter((row) => inRange.has(row.day));
};

const daysWithData = (rows: PageVisitsRow[], page: PageVisitKey) =>
  new Set(
    rows
      .filter((row) => row.page === page && row.visits + row.players > 0)
      .map((row) => row.day)
  );

// Days on which the page has data; today is left out once an earlier day has
// data, so the page's first day still shows numbers.
export const averagingDays = (
  rows: PageVisitsRow[],
  days: string[],
  page: PageVisitKey
): Set<string> => {
  const withData = daysWithData(rows, page);
  const completeDays = days.slice(0, -1);
  const pool = completeDays.some((day) => withData.has(day))
    ? completeDays
    : days;
  return new Set(pool.filter((day) => withData.has(day)));
};

export const averagePerDay = (
  rows: PageVisitsRow[],
  page: PageVisitKey,
  measure: PageMeasure,
  days: Set<string>
): number => {
  if (days.size === 0) return 0;
  let total = 0;
  rows.forEach((row) => {
    if (row.page === page && days.has(row.day)) total += row[measure];
  });
  return total / days.size;
};

const playersOn = (
  rows: PageVisitsRow[],
  page: PageVisitKey,
  days: Set<string>
) =>
  rows.reduce(
    (sum, row) =>
      row.page === page && days.has(row.day) ? sum + row.players : sum,
    0
  );

const fullSiteDays = (
  reportRows: PageVisitsRow[],
  reportDays: string[],
  days: string[]
): Set<string> => {
  const counted = new Set(
    reportRows
      .filter((row) => row.page === 'site' && row.players > 0)
      .map((row) => row.day)
  );
  const firstSiteDay = Array.from(counted).sort()[0];
  if (
    firstSiteDay !== undefined &&
    reportDays.length > 0 &&
    firstSiteDay > reportDays[0]
  ) {
    counted.delete(firstSiteDay);
  }
  const full = new Set(days.filter((day) => counted.has(day)));
  const today = days[days.length - 1];
  if (full.size > 1) full.delete(today);
  return full;
};

// Last 7 complete UTC days against the 7 before them, each week averaged over
// the page's days with data; null when either week has none.
const weeklyChange = (
  reportRows: PageVisitsRow[],
  reportDays: string[],
  page: PageVisitKey
): number | null => {
  if (reportDays.length < 15) return null;
  const weekAverage = (week: string[]) => {
    const weekRows = rowsInDays(reportRows, week);
    return averagePerDay(
      weekRows,
      page,
      'players',
      daysWithData(weekRows, page)
    );
  };
  const lastWeek = reportDays.slice(-8, -1);
  const previousWeek = reportDays.slice(-15, -8);
  if (
    daysWithData(rowsInDays(reportRows, lastWeek), page).size === 0 ||
    daysWithData(rowsInDays(reportRows, previousWeek), page).size === 0
  ) {
    return null;
  }
  const previous = weekAverage(previousWeek);
  return previous > 0 ? weekAverage(lastWeek) / previous - 1 : null;
};

export const pageSummaries = (
  reportRows: PageVisitsRow[],
  reportDays: string[],
  days: string[]
): PageSummary[] => {
  const rows = rowsInDays(reportRows, days);
  const siteDays = fullSiteDays(reportRows, reportDays, days);
  const sitePlayers = playersOn(rows, 'site', siteDays);
  return PROFILE_PAGES.map(({ key, labelKey }) => {
    const perDay = new Map<string, number>(days.map((day) => [day, 0]));
    rows.forEach((row) => {
      if (row.page === key) {
        perDay.set(row.day, (perDay.get(row.day) ?? 0) + row.players);
      }
    });
    return {
      page: key,
      labelKey,
      playersPerDay: averagePerDay(
        rows,
        key,
        'players',
        averagingDays(rows, days, key)
      ),
      share:
        sitePlayers > 0 ? playersOn(rows, key, siteDays) / sitePlayers : null,
      weeklyChange: weeklyChange(reportRows, reportDays, key),
      dailyPlayers: Array.from(perDay.values())
    };
  }).sort((a, b) => b.playersPerDay - a.playersPerDay);
};

export const deviceDays = (
  rows: PageVisitsRow[],
  page: PageVisitKey,
  measure: PageMeasure,
  days: string[]
): DeviceDay[] => {
  const byDay = new Map<string, DeviceDay>(
    days.map((day) => {
      const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
      return [
        day,
        {
          day,
          weekend: weekday === 0 || weekday === 6,
          phone: 0,
          tablet: 0,
          desktop: 0
        }
      ];
    })
  );
  rows.forEach((row) => {
    const point = row.page === page ? byDay.get(row.day) : undefined;
    if (point) point[row.device] += row[measure];
  });
  return Array.from(byDay.values());
};

export const deviceShares = (points: DeviceDay[]): DeviceShares | null => {
  const totals: DeviceShares = { phone: 0, tablet: 0, desktop: 0 };
  points.forEach((point) => {
    PROFILE_DEVICES.forEach((device) => {
      totals[device] += point[device];
    });
  });
  const all = totals.phone + totals.tablet + totals.desktop;
  if (all === 0) return null;
  return {
    phone: totals.phone / all,
    tablet: totals.tablet / all,
    desktop: totals.desktop / all
  };
};
