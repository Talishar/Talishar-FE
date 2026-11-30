import type GameState from '../GameState';

export type ArsenalFlight = {
  player: number;
  uniqueId: string;
  cardNumber: string;
  boltSource: number;
  faceDown: boolean;
};
export type ArsenalFromDeck = {
  id: number;
  flights: ArsenalFlight[];
};

const ANIM_EVENTS = ['ARSENALFROMDECK', 'DECKBOLT'];

const parsePlayer = (raw: string | undefined) => {
  const n = Number(raw);
  return n === 1 || n === 2 ? n : 0;
};

export const parseArsenalFromDeck = (
  payload: GameState,
  prevId: number
): ArsenalFromDeck | null => {
  const events = payload.events ?? [];
  const arsenal = [
    ...(payload.playerOne?.Arsenal ?? []),
    ...(payload.playerTwo?.Arsenal ?? [])
  ];
  const bolts = new Map<number, number>();
  events
    .filter((e) => e.eventType === 'DECKBOLT')
    .forEach((e) => {
      const [rawSource, rawPlayer] = (e.eventValue ?? '').split(':');
      const source = parsePlayer(rawSource);
      const player = parsePlayer(rawPlayer);
      if (source && player) bolts.set(player, source);
    });
  const flights: ArsenalFlight[] = [];
  events
    .filter((e) => e.eventType === 'ARSENALFROMDECK')
    .forEach((e) => {
      const value = e.eventValue ?? '';
      const cut = value.indexOf(':');
      const player = parsePlayer(value.slice(0, cut));
      const uniqueId = cut < 0 ? '' : value.slice(cut + 1);
      if (!player || !uniqueId) return;
      if (flights.some((f) => f.uniqueId === uniqueId)) return;
      const card = arsenal.find((c) => c.uniqueId === uniqueId);
      if (!card?.cardNumber) return;
      flights.push({
        player,
        uniqueId,
        cardNumber: card.cardNumber,
        boltSource: bolts.get(player) ?? 0,
        faceDown: card.facing === 'DOWN'
      });
    });
  if (flights.length === 0) return null;
  return { id: prevId + 1, flights };
};

export const arsenalFromDeckKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => ANIM_EVENTS.includes(e.eventType ?? ''))
    .map((e) => `${e.eventType}=${e.eventValue ?? ''}`);
  if (values.length === 0) return undefined;
  const arsenalIds = [
    ...(payload.playerOne?.Arsenal ?? []),
    ...(payload.playerTwo?.Arsenal ?? [])
  ].map((c) => c.uniqueId ?? '');
  return `${values.join('|')}#${arsenalIds.join(',')}`;
};
