import { useRef } from 'react';
import { useAppSelector } from 'app/Hooks';
import type { RootState } from 'app/Store';
import type GameState from '../GameState';
import type { DeckPut } from './deckPut';
import { getDeckPutSource } from './deckPutSources';

export type AnimSlot =
  | 'arsenalFromDeck'
  | 'contractCompleted'
  | 'deckPut'
  | 'handDraw'
  | 'heroFlip'
  | 'riptideSpikes'
  | 'scabskinRoll'
  | 'sharpen';
export type AnimQueueEntry = { slot: AnimSlot; id: number };

const EVENT_SLOT: Record<string, AnimSlot> = {
  ARSENALFROMDECK: 'arsenalFromDeck',
  CONTRACT_COMPLETED: 'contractCompleted',
  DECKBOLT: 'arsenalFromDeck',
  DECK_PUT: 'deckPut',
  DRAW: 'handDraw',
  HERO_FLIP: 'heroFlip',
  RIPTIDE_SPIKES: 'riptideSpikes',
  SCABSKIN_ROLL: 'scabskinRoll',
  SHARPEN: 'sharpen'
};

export const orderAnimQueue = (
  events: GameState['events'],
  started: AnimQueueEntry[]
): AnimQueueEntry[] => {
  const first = new Map<AnimSlot, number>();
  (events ?? []).forEach((event, index) => {
    const slot = EVENT_SLOT[event.eventType];
    if (slot && !first.has(slot)) first.set(slot, index);
  });
  const at = (entry: AnimQueueEntry) => first.get(entry.slot) ?? Infinity;
  return [...started].sort((a, b) => {
    const diff = at(a) - at(b);
    return Number.isNaN(diff) ? 0 : diff;
  });
};

const isPending = (game: GameState, entry: AnimQueueEntry) => {
  const run = game[entry.slot];
  if (!run || run.id !== entry.id) return false;
  if (entry.slot === 'deckPut')
    return (run as DeckPut).flights.some(
      (f) => getDeckPutSource(f.key) !== null
    );
  return true;
};

const earlierPending = (game: GameState, slot: AnimSlot) => {
  const order = game.animQueue ?? [];
  const i = order.findIndex((e) => e.slot === slot && e.id === game[slot]?.id);
  return i > 0 && order.slice(0, i).some((e) => isPending(game, e));
};

export const useAnimTurn = (slot: AnimSlot): boolean => {
  const id = useAppSelector((state: RootState) => state.game[slot]?.id);
  const blocked = useAppSelector((state: RootState) =>
    earlierPending(state.game, slot)
  );
  const run = useRef<{ id: number; started: boolean } | null>(null);
  if (id === undefined) run.current = null;
  else if (run.current?.id !== id) run.current = { id, started: false };
  const waiting = !!run.current && !run.current.started && blocked;
  if (run.current && !waiting) run.current.started = true;
  return !waiting;
};
