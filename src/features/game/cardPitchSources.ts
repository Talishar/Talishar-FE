import { useSyncExternalStore } from 'react';
import type { Middleware } from '@reduxjs/toolkit';
import type { Card } from '../Card';
import type GameState from '../GameState';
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
const HOLD_ENDS = [
  'game/receiveGameState',
  'game/playCard/rejected',
  'game/expireInFlightPlay',
  'game/expireAwaitingPlayState'
];

let held: CardPitchSource | null = null;
const heldListeners = new Set<() => void>();
const setHeld = (next: CardPitchSource | null) => {
  if (held === next) return;
  held = next;
  heldListeners.forEach((listener) => listener());
};
const subscribeHeld = (listener: () => void) => {
  heldListeners.add(listener);
  return () => {
    heldListeners.delete(listener);
  };
};
export const useHeldPitch = () =>
  useSyncExternalStore(subscribeHeld, () => held);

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

export const cardPitchSnapshot: Middleware = (api) => (next) => (action) => {
  const { type, payload } = action as { type?: string; payload?: GameState };
  if (type && HAND_REMOVALS.includes(type)) {
    const { card } = action.payload as { card: Card };
    const box = releaseHandCard(card.uniqueId);
    const { game } = api.getState() as { game: GameState };
    if (
      box &&
      type !== 'game/queueHandPlay' &&
      game.turnPhase?.turnPhase === 'P'
    )
      setHeld(box);
  }
  if (type === 'game/receiveGameState' && payload) {
    const key = cardPitchKey(payload);
    const state = api.getState() as { game: { cardPitchKey?: string } };
    if (key !== undefined && key !== state.game.cardPitchKey) {
      captureCardPitchSources(payload);
    }
  }
  const result = next(action);
  if (type && HOLD_ENDS.includes(type)) setHeld(null);
  return result;
};
