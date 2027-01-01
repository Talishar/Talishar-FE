import { PageVisitKey } from 'features/settings/pageVisits';
import {
  PageVisitsRow,
  SettingsAdoptionDevice
} from 'interface/API/ModPageAPI';

const PROFILE_PAGES: { key: PageVisitKey; labelKey: string }[] = [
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

interface PageShare {
  page: PageVisitKey;
  labelKey: string;
  playersPerDay: number;
  share: number;
}

interface PageShares {
  fullDays: number;
  sitePlayersPerDay: number;
  pages: PageShare[];
}

// The first day `site` was ever counted started mid-day, so it is left out
// when the report reaches back before it.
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
  return new Set(days.filter((day) => counted.has(day)));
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

export const pageShares = (
  reportRows: PageVisitsRow[],
  reportDays: string[],
  days: string[]
): PageShares => {
  const siteDays = fullSiteDays(reportRows, reportDays, days);
  const fullDays = siteDays.size;
  const sitePlayers = playersOn(reportRows, 'site', siteDays);
  const pages = PROFILE_PAGES.map(({ key, labelKey }) => {
    const players = playersOn(reportRows, key, siteDays);
    return {
      page: key,
      labelKey,
      playersPerDay: fullDays > 0 ? players / fullDays : 0,
      share: sitePlayers > 0 ? players / sitePlayers : 0
    };
  }).sort((a, b) => b.share - a.share);
  return {
    fullDays,
    sitePlayersPerDay: fullDays > 0 ? sitePlayers / fullDays : 0,
    pages
  };
};
