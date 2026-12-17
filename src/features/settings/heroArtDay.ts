import { BACKEND_URL, URL_END_POINT } from 'appConstants';
import {
  SnapshotDevice,
  SnapshotOrientation,
  utcDay
} from './settingsSnapshot';

export type HeroArtMark =
  | 'played'
  | 'animated'
  | 'playedWeek'
  | 'animatedWeek'
  | 'playedMonth'
  | 'animatedMonth';

export interface HeroArtDayBody {
  p: boolean;
  a: boolean;
  pw: boolean;
  aw: boolean;
  pm: boolean;
  am: boolean;
  h?: string;
  g?: boolean;
  d: SnapshotDevice;
  o: SnapshotOrientation;
}

const HERO_ART_DAYS_KEY = 'talishar.heroArtDays';
const HERO_ART_LAST_GAME_KEY = 'talishar.heroArtLastGame';
const DAY_MS = 86400000;

/** Monday of the ISO week as the server counts it (UTC), e.g. "2026-12-14". */
const utcWeek = (now: Date = new Date()): string =>
  utcDay(new Date(now.getTime() - ((now.getUTCDay() + 6) % 7) * DAY_MS));

const utcMonth = (now: Date = new Date()): string =>
  now.toISOString().slice(0, 7);

const markPeriod = (mark: HeroArtMark, now: Date): string => {
  if (mark === 'playedWeek' || mark === 'animatedWeek') return utcWeek(now);
  if (mark === 'playedMonth' || mark === 'animatedMonth') return utcMonth(now);
  return utcDay(now);
};

const readHeroArtDays = (): Partial<Record<HeroArtMark, string>> | null => {
  const stored = window.localStorage.getItem(HERO_ART_DAYS_KEY);
  if (stored === null) return {};
  const parsed: unknown = JSON.parse(stored);
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Partial<Record<HeroArtMark, string>>)
    : null;
};

// A browser that can't keep the note never claims a mark, so it can't count
// again on every game.
export const claimHeroArtDay = (
  mark: HeroArtMark,
  now: Date = new Date()
): boolean => {
  const period = markPeriod(mark, now);
  try {
    const days = readHeroArtDays();
    if (days === null || days[mark] === period) return false;
    window.localStorage.setItem(
      HERO_ART_DAYS_KEY,
      JSON.stringify({ ...days, [mark]: period })
    );
    return readHeroArtDays()?.[mark] === period;
  } catch {
    return false;
  }
};

/**
 * Pass the same time as to claimHeroArtDay, so a send that fails just after
 * UTC midnight still frees the right period.
 */
export const releaseHeroArtDay = (mark: HeroArtMark, claimedAt: Date) => {
  try {
    const days = readHeroArtDays();
    if (days === null || days[mark] !== markPeriod(mark, claimedAt)) return;
    const rest = { ...days };
    delete rest[mark];
    window.localStorage.setItem(HERO_ART_DAYS_KEY, JSON.stringify(rest));
  } catch {
    // Nothing to take back.
  }
};

// Kept in storage, not memory, so a reload of the same game doesn't count it
// again.
export const claimHeroArtGame = (game: string): boolean => {
  try {
    if (window.localStorage.getItem(HERO_ART_LAST_GAME_KEY) === game) {
      return false;
    }
    window.localStorage.setItem(HERO_ART_LAST_GAME_KEY, game);
    return window.localStorage.getItem(HERO_ART_LAST_GAME_KEY) === game;
  } catch {
    return false;
  }
};

export const releaseHeroArtGame = (game: string) => {
  try {
    if (window.localStorage.getItem(HERO_ART_LAST_GAME_KEY) !== game) return;
    window.localStorage.removeItem(HERO_ART_LAST_GAME_KEY);
  } catch {
    // Nothing to take back.
  }
};

export const sendHeroArtMark = async (
  body: HeroArtDayBody
): Promise<boolean> => {
  try {
    await fetch(`${BACKEND_URL}${URL_END_POINT.HERO_ART_METRICS}`, {
      method: 'POST',
      body: JSON.stringify(body),
      keepalive: true,
      credentials: 'omit',
      mode: 'no-cors'
    });
    return true;
  } catch {
    return false;
  }
};
