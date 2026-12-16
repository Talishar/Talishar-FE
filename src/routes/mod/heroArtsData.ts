import {
  HeroArtDecksRow,
  HeroArtHeroRow,
  HeroArtPlayedRow,
  HeroArtReportDays,
  HeroArtVideoRow,
  SettingsAdoptionDevice
} from 'interface/API/ModPageAPI';
import { HERO_ART } from 'routes/game/components/elements/heroArt/heroArtCatalog';

export type HeroArtRange = 7 | 14 | 30;
export type HeroArtDevice = 'all' | SettingsAdoptionDevice;
export type HeroSort = 'least' | 'most';

export const HERO_ART_RANGES: HeroArtRange[] = [7, 14, 30];
export const FEW_PLAYERS = 5;

// The 7-day range still needs the week before it for the weekly change.
export const reportDaysFor = (range: HeroArtRange): HeroArtReportDays =>
  range === 30 ? 30 : 14;

export interface PlayedDay {
  day: string;
  weekend: boolean;
  played: number;
  animated: number;
  without: number;
}

export interface Headline {
  share: number | null;
  animatedPerDay: number;
  playedPerDay: number;
}

export interface DecksSummary {
  last: number | null;
  change: number | null;
  daily: number[];
}

export interface VideoOff {
  share: number | null;
  byDevice: Record<SettingsAdoptionDevice, number | null>;
  change: number | null;
  daily: number[];
}

export interface HeroShare {
  hero: string;
  name: string;
  on: number;
  players: number;
  share: number;
  few: boolean;
}

const DAY_MS = 86400000;

const shiftDay = (day: string, by: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY_MS)
    .toISOString()
    .slice(0, 10);

export const playedDays = (
  rows: HeroArtPlayedRow[],
  days: string[],
  device: HeroArtDevice
): PlayedDay[] => {
  const byDay = new Map<string, PlayedDay>(
    days.map((day) => {
      const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
      return [
        day,
        {
          day,
          weekend: weekday === 0 || weekday === 6,
          played: 0,
          animated: 0,
          without: 0
        }
      ];
    })
  );
  rows.forEach((row) => {
    const point = byDay.get(row.day);
    if (!point || (device !== 'all' && row.device !== device)) return;
    point.played += row.played;
    point.animated += row.animated;
    point.without = Math.max(0, point.played - point.animated);
  });
  return Array.from(byDay.values());
};

// Days with games; today, still in progress, is left out once an earlier day
// has games, so it doesn't pull the daily numbers down.
const countedDays = (points: PlayedDay[]): PlayedDay[] => {
  const withGames = points.filter((point) => point.played > 0);
  const today = points[points.length - 1];
  return withGames.length > 1 && withGames.includes(today)
    ? withGames.filter((point) => point !== today)
    : withGames;
};

const sumOf = (points: PlayedDay[], key: 'played' | 'animated') =>
  points.reduce((sum, point) => sum + point[key], 0);

export const headline = (points: PlayedDay[]): Headline => {
  const counted = countedDays(points);
  const played = sumOf(counted, 'played');
  const animated = sumOf(counted, 'animated');
  return {
    share: played > 0 ? animated / played : null,
    animatedPerDay: counted.length > 0 ? animated / counted.length : 0,
    playedPerDay: counted.length > 0 ? played / counted.length : 0
  };
};

const shareOfWeek = (points: PlayedDay[]): number | null => {
  const played = sumOf(points, 'played');
  return played > 0 ? sumOf(points, 'animated') / played : null;
};

export const weeklyDelta = (reportPoints: PlayedDay[]): number | null => {
  if (reportPoints.length < 14) return null;
  const last = shareOfWeek(reportPoints.slice(-7));
  const previous = shareOfWeek(reportPoints.slice(-14, -7));
  return last === null || previous === null ? null : (last - previous) * 100;
};

export const decksSummary = (
  rows: HeroArtDecksRow[],
  days: string[]
): DecksSummary => {
  const byDay = new Map(rows.map((row) => [row.day, row.players]));
  const inRange = days.filter((day) => byDay.has(day));
  const lastDay = inRange[inRange.length - 1];
  if (lastDay === undefined) return { last: null, change: null, daily: [] };
  const last = byDay.get(lastDay) ?? 0;
  const weekBefore = byDay.get(shiftDay(lastDay, -7));
  return {
    last,
    change: weekBefore === undefined ? null : last - weekBefore,
    daily: inRange.map((day) => byDay.get(day) ?? 0)
  };
};

type OnOff = { on: number; off: number };

const offShare = ({ on, off }: OnOff) =>
  on + off > 0 ? off / (on + off) : null;

const sumVideo = (rows: HeroArtVideoRow[], days: string[]): OnOff => {
  const inDays = new Set(days);
  return rows.reduce(
    (sum, row) =>
      inDays.has(row.day)
        ? { on: sum.on + row.on, off: sum.off + row.off }
        : sum,
    { on: 0, off: 0 }
  );
};

// Summed over the whole range, today included, as the Settings tab sums its
// snapshot rows, so both tabs show the same share for the same range.
export const videoOff = (
  rows: HeroArtVideoRow[],
  reportDays: string[],
  days: string[]
): VideoOff => {
  const forDevice = (device: SettingsAdoptionDevice) =>
    offShare(
      sumVideo(
        rows.filter((row) => row.device === device),
        days
      )
    );
  const last = offShare(sumVideo(rows, reportDays.slice(-7)));
  const previous = offShare(sumVideo(rows, reportDays.slice(-14, -7)));
  return {
    share: offShare(sumVideo(rows, days)),
    byDevice: {
      phone: forDevice('phone'),
      tablet: forDevice('tablet'),
      desktop: forDevice('desktop')
    },
    change:
      reportDays.length < 14 || last === null || previous === null
        ? null
        : (last - previous) * 100,
    daily: days.flatMap((day) => {
      const share = offShare(sumVideo(rows, [day]));
      return share === null ? [] : [share * 100];
    })
  };
};

export const heroShares = (
  rows: HeroArtHeroRow[],
  sort: HeroSort
): HeroShare[] =>
  rows
    .flatMap((row): HeroShare[] => {
      const entry = HERO_ART[row.hero];
      const players = row.on + row.off;
      if (!entry?.video || players <= 0) return [];
      return [
        {
          hero: row.hero,
          name: entry.name,
          on: row.on,
          players,
          share: row.on / players,
          few: players < FEW_PLAYERS
        }
      ];
    })
    .sort(
      (a, b) =>
        (sort === 'least' ? a.share - b.share : 0) ||
        b.players - a.players ||
        a.name.localeCompare(b.name)
    );
