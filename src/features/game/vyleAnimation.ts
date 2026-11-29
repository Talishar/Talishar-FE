import type GameState from '../GameState';

export type VyleTarget = { player: number; cardNumber: string };
export type VyleAnimation = {
  id: number;
  source: number;
  targets: VyleTarget[];
};

export const parseVyleAnimation = (
  events: GameState['events'],
  prevId: number
): VyleAnimation | null => {
  const vyleEvents = (events ?? []).filter((e) => e.eventType === 'VYLE');
  if (vyleEvents.length === 0) return null;
  let source = 0;
  const targets: VyleTarget[] = [];
  vyleEvents.forEach((e) => {
    const [rawSource, rawPlayer, result] = (e.eventValue ?? '').split(':');
    const parsedSource = Number(rawSource);
    if (!source && (parsedSource === 1 || parsedSource === 2)) {
      source = parsedSource;
    }
    const player = Number(rawPlayer);
    if (player !== 1 && player !== 2) return;
    if (!result || result === 'FULL' || result === 'EMPTY') return;
    targets.push({ player, cardNumber: result });
  });
  if (!source || targets.length === 0) return null;
  return { id: prevId + 1, source, targets };
};

export const vyleAnimationKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => e.eventType === 'VYLE')
    .map((e) => e.eventValue ?? '');
  if (values.length === 0) return undefined;
  const arsenalIds = [
    ...(payload.playerOne?.Arsenal ?? []),
    ...(payload.playerTwo?.Arsenal ?? [])
  ].map((c) => c.uniqueId ?? '');
  return `${values.join('|')}#${arsenalIds.join(',')}`;
};
