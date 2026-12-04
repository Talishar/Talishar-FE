export interface GetDeckCardsRequest {
  decklink: string;
}

export interface DeckCardAltArtOptions {
  cardId: string;
  cardName?: string;
  altArts: string[];
  baseCardNumber: string;
  selectedAltPath: string | null;
}

export interface GetDeckCardsResponse {
  cards: DeckCardAltArtOptions[];
  tokens?: DeckCardAltArtOptions[];
  heroCardId?: string;
  heroArt?: string | null;
  message?: string;
}
