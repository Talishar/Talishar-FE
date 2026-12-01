import type GameState from '../GameState';

export type DeckPutFlight = {
  key: string;
  player: number;
  zone: 'HAND' | 'ARS';
  index: number;
  ref: string;
  deckPlayer: number;
  bottom: boolean;
};
export type DeckPut = {
  id: number;
  flights: DeckPutFlight[];
};

const parsePlayer = (raw: string | undefined) => {
  const n = Number(raw);
  return n === 1 || n === 2 ? n : 0;
};

export const parseDeckPutFlights = (payload: GameState): DeckPutFlight[] => {
  const flights: DeckPutFlight[] = [];
  (payload.events ?? [])
    .filter((e) => e.eventType === 'DECK_PUT')
    .forEach((e, n) => {
      const value = e.eventValue ?? '';
      const [rawPlayer, zone, rawIndex, ref, rawDeck, where] = value.split(':');
      const player = parsePlayer(rawPlayer);
      const deckPlayer = parsePlayer(rawDeck);
      const index = Number(rawIndex);
      if (!player || !deckPlayer || !Number.isInteger(index)) return;
      if (zone !== 'HAND' && zone !== 'ARS') return;
      flights.push({
        key: `${n}|${value}`,
        player,
        zone,
        index,
        ref: ref || '-',
        deckPlayer,
        bottom: where === 'BOTTOM'
      });
    });
  return flights;
};

export const parseDeckPut = (
  payload: GameState,
  prevId: number
): DeckPut | null => {
  const flights = parseDeckPutFlights(payload);
  return flights.length ? { id: prevId + 1, flights } : null;
};

export const deckPutKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => e.eventType === 'DECK_PUT')
    .map((e) => e.eventValue ?? '');
  if (values.length === 0) return undefined;
  return `${values.join('|')}#${payload.playerOne?.DeckSize ?? ''},${
    payload.playerTwo?.DeckSize ?? ''
  }`;
};
