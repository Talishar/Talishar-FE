import { useSyncExternalStore } from 'react';
import type { Middleware } from '@reduxjs/toolkit';
import type { Card } from '../Card';
import type GameState from '../GameState';
import { isReducedMotion } from 'features/settings/accessibility';
import {
  CardPitchFlight,
  cardPitchKey,
  parseCardPitchFlights
} from './cardPitch';

// Where each pitched card was on screen just before the new gamestate removed
// it from its zone. Measured in middleware, before the reducer re-renders.
export type CardPitchSource = {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  src: string;
  glow: string;
  radius: string;
};

const sources = new Map<string, CardPitchSource>();

const released = new Map<string, CardPitchSource>();

const HAND_REMOVALS = [
  'game/removeCardFromHand',
  'game/removeHandCard',
  'game/queueHandPlay'
];

export type PitchLanding = {
  x: number;
  y: number;
  w: number;
  h: number;
  pos: string;
  step: number;
};
export type EarlyPitch = {
  uid: string;
  cardNumber: string;
  source: CardPitchSource;
  to: PitchLanding;
  confirmed: boolean;
  done: Promise<void>;
  finish: () => void;
};

const EARLY_MAX_MS = 1000;
export const PITCH_STACK_STEP_EM = 1.5;

let early: EarlyPitch[] = [];
const earlyListeners = new Set<() => void>();
const setEarly = (next: EarlyPitch[]) => {
  early = next;
  earlyListeners.forEach((listener) => listener());
};
const subscribeEarly = (listener: () => void) => {
  earlyListeners.add(listener);
  return () => {
    earlyListeners.delete(listener);
  };
};
export const useEarlyPitches = () =>
  useSyncExternalStore(subscribeEarly, () => early);
export const getEarlyPitch = (uid: string) =>
  early.find((e) => e.uid === uid) ?? null;

export const getCardPitchSource = (key: string) => sources.get(key) ?? null;

const visible = (el: Element | null | undefined): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findVisible = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(visible) ??
  null;

const turnOf = (el: HTMLElement) => {
  let deg = 0;
  let scale = 1;
  let node: HTMLElement | null = el;
  for (let i = 0; i < 3 && node; i++) {
    const t = getComputedStyle(node).transform;
    if (t && t !== 'none') {
      const m = new DOMMatrixReadOnly(t);
      deg += (Math.atan2(m.b, m.a) * 180) / Math.PI;
      scale *= Math.hypot(m.a, m.b);
    }
    node = node.parentElement;
  }
  return { deg, scale };
};

const boxOf = (el: HTMLElement, rotated = false): CardPitchSource => {
  const r = el.getBoundingClientRect();
  const img =
    el instanceof HTMLImageElement
      ? el
      : Array.from(el.querySelectorAll('img')).find(
          (i) => visible(i) && getComputedStyle(i).visibility !== 'hidden'
        );
  const look = img ? getComputedStyle(img) : null;
  const { deg, scale } = rotated ? turnOf(el) : { deg: 0, scale: 1 };
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    w: el.offsetWidth * scale || r.width,
    h: el.offsetHeight * scale || r.height,
    r: deg,
    src: img?.currentSrc || img?.src || '',
    glow: look?.boxShadow ?? 'none',
    radius: look?.borderRadius ?? ''
  };
};

// The image inside a zone if it has one, else the zone itself.
const zoneBox = (zone: HTMLElement | null) => {
  if (!zone) return null;
  const img = Array.from(zone.querySelectorAll('img')).find(visible);
  return boxOf(img ?? zone);
};

const anchor = (name: string, player: number) =>
  findVisible(`[data-anim-anchor="${name}"][data-player="${player}"]`);

const measure = (f: CardPitchFlight): CardPitchSource | null => {
  switch (f.zone) {
    case 'HAND': {
      if (f.ref !== '-') {
        const card = findVisible(`[data-hand-uid="${f.ref}"]`);
        if (card) return boxOf(card, true);
        const left = released.get(f.ref);
        if (left) return left;
      }
      const zone = anchor('hand', f.owner);
      const cards = zone ? Array.from(zone.children).filter(visible) : [];
      const card = cards[Math.min(f.index, cards.length - 1)];
      if (card) return boxOf(card);
      return zone ? boxOf(zone) : null;
    }
    case 'DECK':
      return zoneBox(anchor('deck', f.owner));
  }
  return null;
};

export const captureCardPitchSources = (payload: GameState) => {
  sources.clear();
  parseCardPitchFlights(payload).forEach((f) => {
    const box = measure(f);
    if (box) sources.set(f.key, box);
    released.delete(f.ref);
  });
};

const releaseHandCard = (uid: string | undefined) => {
  if (!uid || uid === '-') return null;
  const el =
    findVisible(`[data-hand-ghost="${uid}"]`) ??
    findVisible(`[data-hand-uid="${uid}"]`);
  if (!el) return null;
  const box = boxOf(el, true);
  released.set(uid, box);
  return box;
};

const pitchLanding = (player: number): PitchLanding | null => {
  const zone = anchor('pitch', player);
  if (!zone) return null;
  const img = zone
    .querySelector('[data-pitch-uid]:last-of-type')
    ?.querySelector('img');
  const r = zone.getBoundingClientRect();
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    w: r.width,
    h: r.height,
    pos: img ? getComputedStyle(img).objectPosition : '',
    step:
      (PITCH_STACK_STEP_EM *
        parseFloat(getComputedStyle(zone).fontSize) *
        r.width) /
      zone.offsetWidth
  };
};

const startEarlyPitch = (
  card: Card,
  source: CardPitchSource,
  player: number
) => {
  if (isReducedMotion()) return;
  const to = pitchLanding(player);
  if (!to || !card.uniqueId) return;
  let finish!: () => void;
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });
  setTimeout(finish, EARLY_MAX_MS);
  setEarly([
    ...early.filter((e) => e.uid !== card.uniqueId),
    {
      uid: card.uniqueId,
      cardNumber: card.cardNumber,
      source,
      to,
      confirmed: false,
      done,
      finish
    }
  ]);
};

const syncEarlyPitches = (type: string | undefined, game: GameState) => {
  const flying = new Set(game.cardPitch?.flights.map((f) => f.ref));
  const inHand = new Set(game.playerOne.Hand?.map((c) => c.uniqueId));
  const waiting = new Set(game.queuedHandPlays?.map((q) => q.card.uniqueId));
  const received = type === 'game/receiveGameState';
  const next = early
    .map((e) =>
      received && !e.confirmed && flying.has(e.uid)
        ? { ...e, confirmed: true }
        : e
    )
    .filter((e) => {
      if (inHand.has(e.uid)) return false;
      if (e.confirmed) return flying.has(e.uid);
      return (
        !received || waiting.has(e.uid) || game.inFlightPlay?.uniqueId === e.uid
      );
    });
  if (next.length !== early.length || next.some((e, i) => e !== early[i]))
    setEarly(next);
};

export const cardPitchSnapshot: Middleware = (api) => (next) => (action) => {
  const { type, payload } = action as { type?: string; payload?: GameState };
  if (type && HAND_REMOVALS.includes(type)) {
    const { card } = action.payload as { card: Card };
    const box = releaseHandCard(card.uniqueId);
    const { game } = api.getState() as { game: GameState };
    if (box && game.turnPhase?.turnPhase === 'P')
      startEarlyPitch(card, box, game.gameInfo.playerID);
  }
  if (type === 'game/receiveGameState' && payload) {
    const key = cardPitchKey(payload);
    const state = api.getState() as { game: { cardPitchKey?: string } };
    if (key !== undefined && key !== state.game.cardPitchKey) {
      captureCardPitchSources(payload);
    }
  }
  const result = next(action);
  if (early.length)
    syncEarlyPitches(type, (api.getState() as { game: GameState }).game);
  return result;
};
