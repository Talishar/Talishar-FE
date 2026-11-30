import type GameState from '../GameState';

export type HeroFlipTarget = {
  player: number;
  from: string;
  to: string;
  toBack: boolean;
};
export type HeroFlip = {
  id: number;
  flips: HeroFlipTarget[];
};

const EVENT = 'HERO_FLIP';

export const parseHeroFlip = (
  payload: GameState,
  prevId: number
): HeroFlip | null => {
  const flips: HeroFlipTarget[] = [];
  (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .forEach((e) => {
      const [rawPlayer, from, to, side] = (e.eventValue ?? '').split(':');
      const player = Number(rawPlayer);
      if ((player !== 1 && player !== 2) || !from || !to) return;
      const existing = flips.find((f) => f.player === player);
      if (existing) {
        existing.to = to;
        existing.toBack = side === 'BACK';
        return;
      }
      flips.push({ player, from, to, toBack: side === 'BACK' });
    });
  const settled = flips.filter((f) => f.from !== f.to);
  return settled.length ? { id: prevId + 1, flips: settled } : null;
};

export const heroFlipKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .map((e) => e.eventValue ?? '');
  if (values.length === 0) return undefined;
  return `${values.join('|')}#${payload.playerOne?.Hero?.cardNumber ?? ''},${
    payload.playerTwo?.Hero?.cardNumber ?? ''
  }`;
};
