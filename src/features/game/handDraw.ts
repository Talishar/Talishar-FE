import type GameState from '../GameState';

export type HandDrawFlight = {
  key: string;
  player: number;
  index: number;
  slot: number;
  uid: string | null;
};
export type HandDraw = { id: number; flights: HandDrawFlight[] };

const EVENT = 'DRAW';

const drawValues = (payload: GameState) =>
  (payload.events ?? [])
    .filter((e) => e.eventType === EVENT)
    .map((e) => e.eventValue ?? '');

export const parseHandDrawFlights = (
  payload: GameState,
  viewerID: number
): HandDrawFlight[] => {
  const bottomID = viewerID === 1 ? 1 : 2;
  const flights: HandDrawFlight[] = [];
  drawValues(payload).forEach((value, n) => {
    const [rawPlayer, rawIndex] = value.split(':');
    const player = Number(rawPlayer);
    const index = Number(rawIndex);
    if (player !== 1 && player !== 2) return;
    if (!Number.isInteger(index) || index < 0) return;
    const side = player === bottomID ? payload.playerOne : payload.playerTwo;
    const raw = side?.Hand?.[index]?.uniqueId;
    const extras =
      side?.Hand?.filter((card) => card.borderColor === '7').length ?? 0;
    flights.push({
      key: `${n}|${value}`,
      player,
      index,
      slot: index + extras,
      uid: typeof raw === 'string' && raw !== '' && raw !== '-' ? raw : null
    });
  });
  return flights;
};

export const parseHandDraw = (
  payload: GameState,
  prevId: number,
  viewerID: number
): HandDraw | null => {
  const flights = parseHandDrawFlights(payload, viewerID);
  return flights.length ? { id: prevId + 1, flights } : null;
};

export const handDrawKey = (payload: GameState): string | undefined => {
  const values = drawValues(payload);
  if (values.length === 0) return undefined;
  return `${values.join('|')}#${payload.playerOne?.DeckSize ?? ''},${
    payload.playerTwo?.DeckSize ?? ''
  },${payload.playerOne?.Hand?.length ?? ''},${
    payload.playerTwo?.Hand?.length ?? ''
  }`;
};
