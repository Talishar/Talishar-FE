import type GameState from '../GameState';

// PLAY_CARD and PITCH_CARD events: a card left a zone and went onto the stack
// or into its player's pitch zone.
// Value: player:cardID:zone:zoneOwner:slotIndex:handRef:hidden:targetUID
// targetUID is the layer's unique ID, or the pitch card's.

export type CardPlayZone = 'HAND' | 'ARS' | 'DECK' | 'BANISH' | 'GY';
export type CardPlayHidden = 'NONE' | 'OPP' | 'ALL';
export type CardPlayDest = 'STACK' | 'PITCH';

export type CardPlayFlight = {
  key: string;
  dest: CardPlayDest;
  player: number;
  cardNumber: string;
  zone: CardPlayZone;
  owner: number;
  index: number;
  ref: string;
  hidden: CardPlayHidden;
  targetUID: string;
};
export type CardPlay = {
  id: number;
  flights: CardPlayFlight[];
};

const EVENT_DEST: Record<string, CardPlayDest> = {
  PLAY_CARD: 'STACK',
  PITCH_CARD: 'PITCH'
};
const ZONES: CardPlayZone[] = ['HAND', 'ARS', 'DECK', 'BANISH', 'GY'];
const HIDDEN: CardPlayHidden[] = ['NONE', 'OPP', 'ALL'];

const parsePlayer = (raw: string | undefined) => {
  const n = Number(raw);
  return n === 1 || n === 2 ? n : 0;
};

export const parseCardPlayFlights = (payload: GameState): CardPlayFlight[] => {
  const flights: CardPlayFlight[] = [];
  (payload.events ?? [])
    .filter((e) => EVENT_DEST[e.eventType])
    .forEach((e, n) => {
      const value = e.eventValue ?? '';
      const [rawPlayer, cardNumber, zone, rawOwner, rawIndex, ref, hidden] =
        value.split(':');
      const targetUID = value.split(':').slice(7).join(':');
      const player = parsePlayer(rawPlayer);
      const owner = parsePlayer(rawOwner);
      const index = Number(rawIndex);
      if (!player || !owner || !cardNumber || !Number.isInteger(index)) return;
      if (!ZONES.includes(zone as CardPlayZone)) return;
      flights.push({
        key: `${n}|${e.eventType}|${value}`,
        dest: EVENT_DEST[e.eventType],
        player,
        cardNumber,
        zone: zone as CardPlayZone,
        owner,
        index,
        ref: ref || '-',
        hidden: HIDDEN.includes(hidden as CardPlayHidden)
          ? (hidden as CardPlayHidden)
          : 'NONE',
        targetUID: targetUID || '-'
      });
    });
  return flights;
};

export const parseCardPlay = (
  payload: GameState,
  prevId: number
): CardPlay | null => {
  const flights = parseCardPlayFlights(payload);
  return flights.length ? { id: prevId + 1, flights } : null;
};

// Target UIDs are unique per move, so the joined values identify the batch
// and re-polls of the same gamestate don't replay it.
export const cardPlayKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => EVENT_DEST[e.eventType])
    .map((e) => `${e.eventType}=${e.eventValue ?? ''}`);
  return values.length ? values.join('|') : undefined;
};

// Whether the viewer saw the card's face before it was played.
export const cardPlayFaceDown = (f: CardPlayFlight, viewerID: number) =>
  f.hidden === 'ALL' || (f.hidden === 'OPP' && viewerID !== f.owner);
