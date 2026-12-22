export interface Card {
  cardNumber: string; // Card number = card ID (e.g. WTR000 = Heart of Fyendal)
  cardName?: string; // Card name for display (e.g. "Command and Conquer")
  pitchValue?: 0 | 1 | 2 | 3; // 1 = red, 2 = yellow, 3 = blue
  action?: number; // action = (ProcessInput mode)
  overlay?: 'none' | 'disabled'; // overlay = 0 is none, 1 is grayed out/disabled
  borderColor?: string; // borderColor = Border Color
  counters?: number; // Counters = number of counters
  actionDataOverride?: string; // actionDataOverride = The value to give to ProcessInput
  lifeCounters?: number; // lifeCounters = Number of life counters
  defCounters?: number; // defCounters = Number of defense counters
  atkCounters?: number; // atkCounters = Number of attack counters
  controller?: number; // controller = Player that controls it (maybe enum?)
  type?: string; // type = card type
  sType?: string; // sType = card subtype
  restriction?: string; // restriction = something preventing the card from being played (or "" if nothing)
  isBroken?: boolean; // isBroken = 1 if card is destroyed
  onChain?: boolean; // onChain = 1 if card is on combat chain (mostly for equipment)
  isFrozen?: boolean; // isFrozen = 1 if frozen
  hasBoundAura?: boolean; // whether one or more auras are bound to this card
  gem?: 'none' | 'inactive' | 'active'; // gem = (0, 1, 2?)
  cardIndex?: number;
  countersMap?: { [key: string]: number }; // string = name of counter, number = number of counters
  label?: string;
  zone?: string;
  slot?: string; // backend-assigned character/equipment board slot
  facing?: 'UP' | 'DOWN' | 'DOWNALL';
  layer?: number; // layer ID number
  layerUID?: string; // unique ID of the layer, stable while it is on the stack
  pitchUID?: string; // unique ID of a card in a pitch zone
  reorderable?: boolean; // can be reordered in the active layers window
  numUses?: number; //How many uses it has remaining (number of weapon attacks for example)
  subcards?: string[]; //What cards are under this one? (For example, Material cards)
  marked?: boolean; // marked = 1 if marked
  tapped?: boolean; // tapped = 1 if tapped
  uniqueId?: string;
  linkUid?: string; // uniqueId of the board object this copy points at, when uniqueId is reused as a list key
  isOpponent?: boolean; // isOpponent = whether the card belongs to the opponent
  holoCounters?: boolean; // holoCounters = 1 if the card has holographic counters
  goAgain?: boolean; // goAgain = 1 if the card on the layer has go again
  blockValue?: number | '*';
  powerValue?: number;
  section?: string; // multi-select popups: heading this card is grouped under
  limitGroup?: string; // multi-select popups: key into formOptions.groupLimits
  pile?: string; // graveyard/banish pile code (INT, PLAY, BLOODDEBT, DOWN, ...) or a source card name
}

const COMMA = 44;

export const cardHasSubtype = (
  card: Card | undefined,
  subtype: string
): boolean => {
  const sType = card?.sType;
  if (!sType) return false;

  let index = sType.indexOf(subtype);
  while (index !== -1) {
    const end = index + subtype.length;
    if (
      (index === 0 || sType.charCodeAt(index - 1) === COMMA) &&
      (end === sType.length || sType.charCodeAt(end) === COMMA)
    ) {
      return true;
    }
    index = sType.indexOf(subtype, index + 1);
  }
  return false;
};

export const isAllyCard = (card: Card | undefined): boolean =>
  cardHasSubtype(card, 'Ally');
