import type GameState from '../GameState';

export type ContractMark = { link: number; card: number };
export type ContractCompleted = { id: number; marks: ContractMark[] };

const EVENT = 'CONTRACT_COMPLETED';

const contractValues = (payload: GameState) =>
  (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .map((e) => e.eventValue ?? '');

const isIndex = (value: number) => Number.isInteger(value) && value >= 0;

export const parseContractCompleted = (
  payload: GameState,
  prevId: number
): ContractCompleted | null => {
  const marks: ContractMark[] = [];
  contractValues(payload).forEach((value) => {
    const [, link, card] = value.split(':').map(Number);
    if (!isIndex(link) || !isIndex(card)) return;
    if (marks.some((m) => m.link === link && m.card === card)) return;
    marks.push({ link, card });
  });
  return marks.length ? { id: prevId + 1, marks } : null;
};

export const contractCompletedKey = (
  payload: GameState
): string | undefined => {
  const values = contractValues(payload);
  if (values.length === 0) return undefined;
  return `${values.join('|')}#${payload.gameDynamicInfo?.turnNo ?? ''}`;
};
