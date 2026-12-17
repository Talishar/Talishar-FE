import {
  HeroArtGameRow,
  HeroArtPeriodRow,
  HeroArtPlayedRow,
  SettingsAdoptionDevice
} from 'interface/API/ModPageAPI';
import { HERO_ART } from 'routes/game/components/elements/heroArt/heroArtCatalog';

export type HeroArtPeriod = 'day' | 'week' | 'month';
export type HeroArtDevice = 'all' | SettingsAdoptionDevice;

export const HERO_ART_PERIODS: HeroArtPeriod[] = ['day', 'week', 'month'];
const FEW_GAMES = 5;

const BUCKET_COUNTS: Record<HeroArtPeriod, number> = {
  day: 30,
  week: 12,
  month: 6
};

export interface PeriodBucket {
  start: string;
  weekend: boolean;
  played: number;
  animated: number;
  without: number;
}

export interface Headline {
  share: number | null;
  animated: number;
  played: number;
}

export interface HeroGames {
  hero: string;
  name: string;
  on: number;
  games: number;
  share: number;
  few: boolean;
}

const DAY_MS = 86400000;

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

const bucketStarts = (period: HeroArtPeriod, now: Date): string[] => {
  const count = BUCKET_COUNTS[period];
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  return Array.from({ length: count }, (_, index) => {
    const back = count - 1 - index;
    if (period === 'day') return isoDay(today - back * DAY_MS);
    if (period === 'week') {
      const monday = today - ((now.getUTCDay() + 6) % 7) * DAY_MS;
      return isoDay(monday - back * 7 * DAY_MS);
    }
    return isoDay(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
  });
};

export const periodBuckets = (
  period: HeroArtPeriod,
  now: Date,
  played: HeroArtPlayedRow[],
  periods: HeroArtPeriodRow[],
  device: HeroArtDevice
): PeriodBucket[] => {
  const byStart = new Map<string, PeriodBucket>(
    bucketStarts(period, now).map((start) => {
      const weekday = new Date(`${start}T00:00:00Z`).getUTCDay();
      return [
        start,
        {
          start,
          weekend: period === 'day' && (weekday === 0 || weekday === 6),
          played: 0,
          animated: 0,
          without: 0
        }
      ];
    })
  );
  const rows =
    period === 'day'
      ? played.map((row) => ({ ...row, start: row.day }))
      : periods.filter((row) => row.period === period);
  rows.forEach((row) => {
    const bucket = byStart.get(row.start);
    if (!bucket || (device !== 'all' && row.device !== device)) return;
    bucket.played += row.played;
    bucket.animated += row.animated;
    bucket.without = Math.max(0, bucket.played - bucket.animated);
  });
  return Array.from(byStart.values());
};

export const headline = (buckets: PeriodBucket[]): Headline => {
  const current = buckets[buckets.length - 1];
  const played = current?.played ?? 0;
  const animated = current?.animated ?? 0;
  return { share: played > 0 ? animated / played : null, animated, played };
};

const shortNameCounts = Object.values(HERO_ART).reduce((counts, entry) => {
  const short = entry.name.split(',')[0];
  counts.set(short, (counts.get(short) ?? 0) + 1);
  return counts;
}, new Map<string, number>());

/** "Dr. Mortimer"; the full name when another hero shares the short one. */
const heroShortName = (cardId: string): string => {
  const name = HERO_ART[cardId]?.name ?? cardId;
  const short = name.split(',')[0];
  return (shortNameCounts.get(short) ?? 0) > 1 ? name : short;
};

// The report holds games from the earlier of this week's Monday and the 1st,
// so each period keeps the rows from its own start.
export const heroGames = (
  rows: HeroArtGameRow[],
  start: string | undefined
): HeroGames[] => {
  if (start === undefined) return [];
  const byHero = new Map<string, { on: number; off: number }>();
  rows.forEach((row) => {
    if (row.day < start || !HERO_ART[row.hero]?.video) return;
    const sum = byHero.get(row.hero) ?? { on: 0, off: 0 };
    byHero.set(row.hero, { on: sum.on + row.on, off: sum.off + row.off });
  });
  return Array.from(byHero.entries())
    .flatMap(([hero, { on, off }]): HeroGames[] => {
      const games = on + off;
      if (on <= 0) return [];
      return [
        {
          hero,
          name: heroShortName(hero),
          on,
          games,
          share: on / games,
          few: games < FEW_GAMES
        }
      ];
    })
    .sort(
      (a, b) =>
        Number(a.few) - Number(b.few) ||
        b.share - a.share ||
        b.games - a.games ||
        a.name.localeCompare(b.name)
    );
};
