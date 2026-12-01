import type GameState from '../GameState';

export type RiptideSpikes = {
  id: number;
  targets: number[];
};

const EVENT = 'RIPTIDE_SPIKES';

export const parseRiptideSpikes = (
  payload: GameState,
  prevId: number
): RiptideSpikes | null => {
  const targets: number[] = [];
  (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .forEach((e) => {
      const target = Number((e.eventValue ?? '').split(':')[1]);
      if ((target === 1 || target === 2) && !targets.includes(target))
        targets.push(target);
    });
  return targets.length ? { id: prevId + 1, targets } : null;
};

export const riptideSpikesKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .map((e) => e.eventValue ?? '');
  if (values.length === 0) return undefined;
  return `${values.join('|')}#${payload.playerOne?.Health ?? ''},${
    payload.playerTwo?.Health ?? ''
  }`;
};
