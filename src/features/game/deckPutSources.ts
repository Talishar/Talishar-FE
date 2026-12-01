import type { Middleware } from '@reduxjs/toolkit';
import type GameState from '../GameState';
import { DeckPutFlight, deckPutKey, parseDeckPutFlights } from './deckPut';

export type DeckPutSource = {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
};

const sources = new Map<string, DeckPutSource>();

export const getDeckPutSource = (key: string) => sources.get(key) ?? null;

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

const boxOf = (el: HTMLElement, rotated = false): DeckPutSource => {
  const r = el.getBoundingClientRect();
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    w: el.offsetWidth || r.width,
    h: el.offsetHeight || r.height,
    r: rotated ? rotationOf(el) : 0
  };
};

const measure = (f: DeckPutFlight): DeckPutSource | null => {
  if (f.zone === 'ARS') {
    const zone = findVisible(
      `[data-anim-anchor="arsenal"][data-player="${f.player}"]`
    );
    const slot = zone?.querySelector<HTMLElement>(
      `[data-arsenal-index="${f.index}"]`
    );
    const img = slot?.querySelector('img');
    if (visible(img)) return boxOf(img);
    return visible(slot) ? boxOf(slot) : null;
  }
  if (f.ref !== '-') {
    const card = findVisible(`[data-hand-uid="${f.ref}"]`);
    if (card) return boxOf(card, true);
  }
  const zone = findVisible(
    `[data-anim-anchor="hand"][data-player="${f.player}"]`
  );
  const cards = zone ? Array.from(zone.children).filter(visible) : [];
  const card = cards[Math.min(f.index, cards.length - 1)];
  return card ? boxOf(card) : null;
};

export const captureDeckPutSources = (payload: GameState) => {
  sources.clear();
  parseDeckPutFlights(payload).forEach((f) => {
    const box = measure(f);
    if (box) sources.set(f.key, box);
  });
};

export const deckPutSnapshot: Middleware = (api) => (next) => (action) => {
  const { type, payload } = action as { type?: string; payload?: GameState };
  if (type === 'game/receiveGameState' && payload) {
    const key = deckPutKey(payload);
    const state = api.getState() as { game: { deckPutKey?: string } };
    if (key !== undefined && key !== state.game.deckPutKey) {
      captureDeckPutSources(payload);
    }
  }
  return next(action);
};
