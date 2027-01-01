import type GameState from '../GameState';

// PITCH_CARD events: a card left a zone and went into its player's pitch zone.
// Value: player:cardID:zone:zoneOwner:slotIndex:handRef:hidden:targetUID
// targetUID is the unique ID of the card in the pitch zone.

export type CardPitchZone = 'HAND' | 'DECK';
export type CardPitchHidden = 'NONE' | 'OPP' | 'ALL';

export type CardPitchFlight = {
  key: string;
  player: number;
  cardNumber: string;
  zone: CardPitchZone;
  owner: number;
  index: number;
  ref: string;
  hidden: CardPitchHidden;
  targetUID: string;
};
export type CardPitch = {
  id: number;
  flights: CardPitchFlight[];
};

const EVENT_TYPE = 'PITCH_CARD';
const ZONES: CardPitchZone[] = ['HAND', 'DECK'];
const HIDDEN: CardPitchHidden[] = ['NONE', 'OPP', 'ALL'];

const parsePlayer = (raw: string | undefined) => {
  const n = Number(raw);
  return n === 1 || n === 2 ? n : 0;
};

export const parseCardPitchFlights = (
  payload: GameState
): CardPitchFlight[] => {
  const flights: CardPitchFlight[] = [];
  (payload.events ?? [])
    .filter((e) => e.eventType === EVENT_TYPE)
    .forEach((e, n) => {
      const value = e.eventValue ?? '';
      const [rawPlayer, cardNumber, zone, rawOwner, rawIndex, ref, hidden] =
        value.split(':');
      const targetUID = value.split(':').slice(7).join(':');
      const player = parsePlayer(rawPlayer);
      const owner = parsePlayer(rawOwner);
      const index = Number(rawIndex);
      if (!player || !owner || !cardNumber || !Number.isInteger(index)) return;
      if (!ZONES.includes(zone as CardPitchZone)) return;
      flights.push({
        key: `${n}|${value}`,
        player,
        cardNumber,
        zone: zone as CardPitchZone,
        owner,
        index,
        ref: ref || '-',
        hidden: HIDDEN.includes(hidden as CardPitchHidden)
          ? (hidden as CardPitchHidden)
          : 'NONE',
        targetUID: targetUID || '-'
      });
    });
  return flights;
};

export const parseCardPitch = (
  payload: GameState,
  prevId: number
): CardPitch | null => {
  const flights = parseCardPitchFlights(payload);
  return flights.length ? { id: prevId + 1, flights } : null;
};

// Target UIDs are unique per move, so the joined values identify the batch
// and re-polls of the same gamestate don't replay it.
export const cardPitchKey = (payload: GameState): string | undefined => {
  const values = (payload.events ?? [])
    .filter((e) => e.eventType === EVENT_TYPE)
    .map((e) => e.eventValue ?? '');
  return values.length ? values.join('|') : undefined;
};

// Whether the viewer saw the card's face before it was pitched.
export const cardPitchFaceDown = (f: CardPitchFlight, viewerID: number) =>
  f.hidden === 'ALL' || (f.hidden === 'OPP' && viewerID !== f.owner);
