import { useEffect, useSyncExternalStore } from 'react';
import { Card } from 'features/Card';

export type CardPreviewState = {
  popupOn: boolean;
  popupCard?: Card;
  xCoord?: number;
  yCoord?: number;
  isOpponent?: boolean;
  presentation?: 'floating' | 'mobile-modal';
  owner?: string;
  effectsLink?: number;
};

const CLOSED: CardPreviewState = { popupOn: false, popupCard: undefined };

let snapshot: CardPreviewState = CLOSED;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) listener();
};

const subscribe = (onStoreChange: () => void) => {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
};

const getSnapshot = () => snapshot;

export function setCardPreview(next: {
  cardNumber: string;
  xCoord?: number;
  yCoord?: number;
  isOpponent?: boolean;
  presentation?: 'floating' | 'mobile-modal';
  owner?: string;
  effectsLink?: number;
}): void {
  const previous = snapshot;
  const presentation = next.presentation ?? 'floating';
  if (
    previous.popupOn &&
    previous.popupCard?.cardNumber === next.cardNumber &&
    previous.xCoord === next.xCoord &&
    previous.yCoord === next.yCoord &&
    previous.isOpponent === next.isOpponent &&
    previous.presentation === presentation &&
    previous.owner === next.owner &&
    previous.effectsLink === next.effectsLink
  ) {
    return;
  }

  snapshot = {
    popupOn: true,
    popupCard: { cardNumber: next.cardNumber },
    xCoord: next.xCoord,
    yCoord: next.yCoord,
    isOpponent: next.isOpponent,
    presentation,
    owner: next.owner,
    effectsLink: next.effectsLink
  };
  emit();
}

export function clearCardPreview(owner?: string): void {
  if (snapshot === CLOSED) return;
  if (owner !== undefined && snapshot.owner !== owner) return;
  snapshot = CLOSED;
  emit();
}

export function useCardPreview(): CardPreviewState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useOwnsCardPreview(owner: string): boolean {
  const getOwned = () => snapshot.popupOn && snapshot.owner === owner;
  return useSyncExternalStore(subscribe, getOwned, getOwned);
}

export function getCardPreview(): CardPreviewState {
  return snapshot;
}

let cardDragActive = false;

export function isCardDragActive(): boolean {
  return cardDragActive;
}

// Cards passed over while another card is being dragged must not react as if
// hovered.
export function useMarkCardDrag(isDragging: boolean): void {
  useEffect(() => {
    if (!isDragging) return;
    cardDragActive = true;
    return () => {
      cardDragActive = false;
    };
  }, [isDragging]);
}
