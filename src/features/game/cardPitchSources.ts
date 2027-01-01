import type { Middleware } from '@reduxjs/toolkit';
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
};

const sources = new Map<string, CardPitchSource>();

export const getCardPitchSource = (key: string) => sources.get(key) ?? null;

const visible = (el: Element | null | undefined): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findVisible = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(visible) ??
  null;

const rotationOf = (el: HTMLElement) => {
  let deg = 0;
  let node: HTMLElement | null = el;
  for (let i = 0; i < 3 && node; i++) {
    const t = getComputedStyle(node).transform;
    if (t && t !== 'none') {
      const m = new DOMMatrixReadOnly(t);
      deg += (Math.atan2(m.b, m.a) * 180) / Math.PI;
    }
    node = node.parentElement;
  }
  return deg;
};

const boxOf = (el: HTMLElement, rotated = false): CardPitchSource => {
  const r = el.getBoundingClientRect();
  const img =
    el instanceof HTMLImageElement
      ? el
      : el.querySelector<HTMLImageElement>('img');
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    w: el.offsetWidth || r.width,
    h: el.offsetHeight || r.height,
    r: rotated ? rotationOf(el) : 0,
    src: img?.currentSrc || img?.src || ''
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
  });
};

export const cardPitchSnapshot: Middleware = (api) => (next) => (action) => {
  const { type, payload } = action as { type?: string; payload?: GameState };
  if (type === 'game/receiveGameState' && payload) {
    const key = cardPitchKey(payload);
    const state = api.getState() as { game: { cardPitchKey?: string } };
    if (key !== undefined && key !== state.game.cardPitchKey) {
      captureCardPitchSources(payload);
    }
  }
  return next(action);
};
