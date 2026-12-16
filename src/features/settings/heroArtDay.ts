import { BACKEND_URL, URL_END_POINT } from 'appConstants';
import {
  SnapshotDevice,
  SnapshotOrientation,
  utcDay
} from './settingsSnapshot';

export type HeroArtMark = 'played' | 'animated';

export interface HeroArtDayBody {
  p: boolean;
  a: boolean;
  d: SnapshotDevice;
  o: SnapshotOrientation;
}

const HERO_ART_DAYS_KEY = 'talishar.heroArtDays';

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
  const today = utcDay(now);
  try {
    const days = readHeroArtDays();
    if (days === null || days[mark] === today) return false;
    window.localStorage.setItem(
      HERO_ART_DAYS_KEY,
      JSON.stringify({ ...days, [mark]: today })
    );
    return readHeroArtDays()?.[mark] === today;
  } catch {
    return false;
  }
};

/**
 * Pass the same time as to claimHeroArtDay, so a send that fails just after
 * UTC midnight still frees the right day.
 */
export const releaseHeroArtDay = (mark: HeroArtMark, claimedAt: Date) => {
  try {
    const days = readHeroArtDays();
    if (days === null || days[mark] !== utcDay(claimedAt)) return;
    const rest = { ...days };
    delete rest[mark];
    window.localStorage.setItem(HERO_ART_DAYS_KEY, JSON.stringify(rest));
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
