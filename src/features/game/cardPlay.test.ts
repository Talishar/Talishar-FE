import { describe, expect, it } from 'vitest';
import type GameState from '../GameState';
import {
  cardPlayFaceDown,
  cardPlayKey,
  parseCardPlay,
  parseCardPlayFlights
} from './cardPlay';

const withEvents = (...values: string[]) =>
  ({
    events: values.map((eventValue) => ({ eventType: 'PLAY_CARD', eventValue }))
  } as unknown as GameState);

describe('PLAY_CARD events', () => {
  it('parses a play from hand', () => {
    const [f] = parseCardPlayFlights(
      withEvents(
        '1:command_and_conquer_red:HAND:1:3:h12:OPP:1;command_and_conquer_red;40'
      )
    );
    expect(f).toMatchObject({
      player: 1,
      cardNumber: 'command_and_conquer_red',
      zone: 'HAND',
      owner: 1,
      index: 3,
      ref: 'h12',
      hidden: 'OPP',
      dest: 'STACK',
      targetUID: '1;command_and_conquer_red;40'
    });
  });

  it('parses a pitch alongside a play', () => {
    const payload = {
      events: [
        { eventType: 'PLAY_CARD', eventValue: '1:x:HAND:1:0:h1:OPP:layer' },
        { eventType: 'PITCH_CARD', eventValue: '1:y:HAND:1:2:h3:OPP:1;y;9' }
      ]
    } as unknown as GameState;
    const flights = parseCardPlayFlights(payload);
    expect(flights.map((f) => [f.dest, f.cardNumber, f.targetUID])).toEqual([
      ['STACK', 'x', 'layer'],
      ['PITCH', 'y', '1;y;9']
    ]);
    expect(new Set(flights.map((f) => f.key)).size).toBe(2);
    expect(cardPlayKey(payload)).toContain('PITCH_CARD=');
  });

  it('skips malformed values and unknown zones', () => {
    expect(
      parseCardPlayFlights(
        withEvents(
          '',
          '1:x:PLAY:1:0:-:NONE:u',
          '3:x:HAND:1:0:-:NONE:u',
          '1:x:GY:1:abc:-:NONE:u'
        )
      )
    ).toEqual([]);
  });

  it('ignores other event types', () => {
    const payload = {
      events: [{ eventType: 'DRAW', eventValue: '1:0' }]
    } as unknown as GameState;
    expect(parseCardPlay(payload, 0)).toBeNull();
    expect(cardPlayKey(payload)).toBeUndefined();
  });

  it('numbers each batch after the last one', () => {
    expect(parseCardPlay(withEvents('2:x:ARS:2:1:-:NONE:u'), 4)?.id).toBe(5);
  });

  it('shows the back only to players who could not see the card', () => {
    const [hand, deck, banish] = parseCardPlayFlights(
      withEvents(
        '1:x:HAND:1:0:-:OPP:a',
        '1:x:DECK:1:0:-:ALL:b',
        '2:x:BANISH:1:0:-:NONE:c'
      )
    );
    expect(cardPlayFaceDown(hand, 1)).toBe(false);
    expect(cardPlayFaceDown(hand, 2)).toBe(true);
    expect(cardPlayFaceDown(hand, 3)).toBe(true);
    expect(cardPlayFaceDown(deck, 1)).toBe(true);
    expect(cardPlayFaceDown(banish, 1)).toBe(false);
  });
});
