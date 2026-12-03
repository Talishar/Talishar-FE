import type GameState from '../GameState';

export type SharpenTarget = { player: number; uid: string; level: number };

export type Sharpen = {
  id: number;
  targets: SharpenTarget[];
};

const EVENT = 'SHARPEN';

export const parseSharpen = (
  payload: GameState,
  prevId: number
): Sharpen | null => {
  const byUid = new Map<string, SharpenTarget>();
  (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .forEach((e) => {
      const [player, uid, total] = (e.eventValue ?? '').split(':');
      const p = Number(player);
      const count = Number(total);
      if ((p !== 1 && p !== 2) || !uid || !(count > 0)) return;
      byUid.set(uid, { player: p, uid, level: Math.min(3, count) });
    });
  const targets = Array.from(byUid.values());
  return targets.length ? { id: prevId + 1, targets } : null;
};

export const sharpenKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .map((e) => e.eventValue ?? '');
  if (values.length === 0) return undefined;
  return `${values.join('|')}#${payload.playerOne?.Health ?? ''},${
    payload.playerTwo?.Health ?? ''
  }`;
};
