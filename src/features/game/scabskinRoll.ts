import type GameState from '../GameState';

export type ScabskinRoll = {
  id: number;
  player: number;
  roll: number;
};

const EVENT = 'SCABSKIN_ROLL';

const rollValues = (payload: GameState) =>
  (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .map((e) => e.eventValue ?? '');

export const parseScabskinRoll = (
  payload: GameState,
  prevId: number
): ScabskinRoll | null => {
  const [player, roll] = (rollValues(payload).pop() ?? '')
    .split(':')
    .map(Number);
  if (player !== 1 && player !== 2) return null;
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) return null;
  return { id: prevId + 1, player, roll };
};

export const scabskinRollKey = (payload: GameState): string | undefined => {
  const values = rollValues(payload);
  if (values.length === 0) return undefined;
  return `${values.join('|')}#${payload.gameDynamicInfo?.turnNo ?? ''}`;
};
