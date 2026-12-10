import { BACKEND_URL, URL_END_POINT } from 'appConstants';
import {
  SnapshotDevice,
  SnapshotOrientation,
  utcDay
} from './settingsSnapshot';

export type PageVisitKey =
  | 'profile'
  | 'match-history'
  | 'replays'
  | 'mastery'
  | 'decks'
  | 'site';

export interface PageVisit {
  p: PageVisitKey;
  f: boolean;
  d: SnapshotDevice;
  o: SnapshotOrientation;
}

const VISIT_DAYS_KEY = 'talishar.pageVisitDays';

// Exact paths only: a prefix match on /user/profile would also count the
// Patreon and Metafy link pages under it.
const PAGE_PATHS: Record<string, PageVisitKey> = {
  '/user/profile': 'profile',
  '/match-history': 'match-history',
  '/game/load': 'replays',
  '/mastery': 'mastery',
  '/user/decks': 'decks'
};

export const pageVisitKey = (pathname: string): PageVisitKey | null => {
  const path = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return Object.prototype.hasOwnProperty.call(PAGE_PATHS, path)
    ? PAGE_PATHS[path]
    : null;
};

const readVisitDays = (): Record<string, string> | null => {
  const stored = window.localStorage.getItem(VISIT_DAYS_KEY);
  if (stored === null) return {};
  const parsed: unknown = JSON.parse(stored);
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, string>)
    : null;
};

// A browser that can't keep the note never claims a first visit, so it can't
// count as a new player on every open.
export const claimPageVisitDay = (
  page: PageVisitKey,
  now: Date = new Date()
): boolean => {
  const today = utcDay(now);
  try {
    const days = readVisitDays();
    if (days === null || days[page] === today) return false;
    window.localStorage.setItem(
      VISIT_DAYS_KEY,
      JSON.stringify({ ...days, [page]: today })
    );
    return readVisitDays()?.[page] === today;
  } catch {
    return false;
  }
};

/**
 * Pass the same time as to claimPageVisitDay, so a send that fails just after
 * UTC midnight still frees the right day.
 */
export const releasePageVisitDay = (page: PageVisitKey, claimedAt: Date) => {
  try {
    const days = readVisitDays();
    if (days === null || days[page] !== utcDay(claimedAt)) return;
    const rest = { ...days };
    delete rest[page];
    window.localStorage.setItem(VISIT_DAYS_KEY, JSON.stringify(rest));
  } catch {
    // Nothing to take back.
  }
};

export const sendPageVisit = async (visit: PageVisit): Promise<boolean> => {
  try {
    await fetch(`${BACKEND_URL}${URL_END_POINT.PAGE_METRICS}`, {
      method: 'POST',
      body: JSON.stringify(visit),
      keepalive: true,
      credentials: 'omit',
      mode: 'no-cors'
    });
    return true;
  } catch {
    return false;
  }
};
