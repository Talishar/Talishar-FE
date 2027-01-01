import { describe, expect, it } from 'vitest';
import type GameState from '../GameState';
import {
  cardPitchFaceDown,
  cardPitchKey,
  parseCardPitch,
  parseCardPitchFlights
} from './cardPitch';

const withEvents = (...values: string[]) =>
  ({
    events: values.map((eventValue) => ({
      eventType: 'PITCH_CARD',
      eventValue
    }))
  } as unknown as GameState);

describe('PITCH_CARD events', () => {
  it('parses a pitch from hand', () => {
    const [f] = parseCardPitchFlights(withEvents('1:y:HAND:1:2:h3:OPP:1;y;9'));
    expect(f).toMatchObject({
      player: 1,
      cardNumber: 'y',
      zone: 'HAND',
      owner: 1,
      index: 2,
      ref: 'h3',
      hidden: 'OPP',
      targetUID: '1;y;9'
    });
  });

  it('skips malformed values and unknown zones', () => {
    expect(
      parseCardPitchFlights(
        withEvents(
          '',
          '1:x:PLAY:1:0:-:NONE:u',
          '3:x:HAND:1:0:-:NONE:u',
          '1:x:DECK:1:abc:-:NONE:u'
        )
      )
    ).toEqual([]);
  });

  it('ignores other event types', () => {
    const payload = {
      events: [{ eventType: 'DRAW', eventValue: '1:0' }]
    } as unknown as GameState;
    expect(parseCardPitch(payload, 0)).toBeNull();
    expect(cardPitchKey(payload)).toBeUndefined();
  });

  it('numbers each batch after the last one', () => {
    expect(parseCardPitch(withEvents('2:x:HAND:2:1:-:OPP:u'), 4)?.id).toBe(5);
  });

  it('shows the back only to players who could not see the card', () => {
    const [hand, deck] = parseCardPitchFlights(
      withEvents('1:x:HAND:1:0:-:OPP:a', '1:x:DECK:1:0:-:ALL:b')
    );
    expect(cardPitchFaceDown(hand, 1)).toBe(false);
    expect(cardPitchFaceDown(hand, 2)).toBe(true);
    expect(cardPitchFaceDown(hand, 3)).toBe(true);
    expect(cardPitchFaceDown(deck, 1)).toBe(true);
  });
});
