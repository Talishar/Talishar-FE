import { GetLobbyRefreshResponse } from 'interface/API/GetLobbyRefresh.php';
import Button from './Button';
import { Card } from './Card';
import CombatChainLink from './CombatChainLink';
import { GameDynamicInfo } from './GameDynamicInfo';
import GameStaticInfo from './GameStaticInfo';
import Player from './Player';
import { PlayerPresence } from './PlayerPresence';
import type { AnimQueueEntry } from './game/animQueue';
import type { ArsenalFromDeck } from './game/arsenalFromDeck';
import type { CardPitch } from './game/cardPitch';
import type { DeckPut } from './game/deckPut';
import type { HandDraw } from './game/handDraw';
import type { HeroFlip } from './game/heroFlip';
import type { RiptideSpikes } from './game/riptideSpikes';
import type { ScabskinRoll } from './game/scabskinRoll';
import type { Sharpen } from './game/sharpen';

export type ResultPending = {
  deadline: number;
  requestedBy: number;
  requestScope: string;
  requestDeadline: number;
  declines: number;
  declineLimit: number;
};

export type QueuedHandPlay = {
  card: Card;
  index: number;
  mode: number | undefined;
  missing?: boolean;
  pitchCost?: number;
};

export default interface GameState {
  gameInfo: GameStaticInfo;
  gameDynamicInfo: GameDynamicInfo;
  playerOne: Player;
  playerTwo: Player;
  activeChainLink?: CombatChainLink;
  oldCombatChain?: CombatChainLink[];
  amIActivePlayer?: boolean;
  turnPlayer?: number;
  otherPlayer?: number;
  clock?: number;
  popup?: {
    popupOn?: boolean;
    popupCard?: Card;
    xCoord?: number;
    yCoord?: number;
    isOpponent?: boolean;
  };
  playCardMessage?: {
    popUpOn?: boolean;
    message?: string;
  };
  cardListFocus?: {
    cardList?: Card[];
    originalCardList?: Card[];
    name?: string;
    active?: boolean;
    apiCall?: boolean;
    apiQuery?: string;
    popupType?: string;
    isSorted?: boolean;
  };
  cardListZoneSortChoices?: Record<string, boolean>;
  activeLayers?: {
    active?: boolean;
    cardList?: Card[];
    target?: string;
    isReorderable?: boolean;
  };
  chatLog?: string[];
  opponentIsTyping?: boolean;
  opponentPresence?: PlayerPresence | null;
  isUpdateInProgress?: boolean;
  isPlayerInputInProgress?: boolean;
  pendingHandRemoval?: { card: Card; index: number };
  queuedHandPlays?: QueuedHandPlay[];
  sentPitch?: string;
  inFlightPlay?: { requestId: string; uniqueId?: string };
  isAwaitingPlayState?: boolean;
  awaitingPlayRequestId?: string;
  buttonInput?: 'inflight' | 'awaiting';
  playerInputRequestId?: string;
  turnPhase?: {
    turnPhase?: string;
    layer?: string;
    caption?: string;
  };
  optionsMenu?: {
    active?: boolean;
  };
  inventoryOpen?: boolean;
  playerInputPopUp?: {
    active?: boolean;
    buttons?: Button[];
    popup?: {
      active?: boolean;
      size?: number;
      big?: boolean;
      overCombatChain?: boolean;
      id?: string;
      title?: string;
      canClose?: number;
      additionalComments?: string;
      cards?: Card[];
      topCards?: Card[];
      bottomCards?: Card[];
      customInput?: string;
      sourceCard?: string;
      deckTopCard?: string;
      deckTopIsOpponent?: boolean;
    };
    multiChooseText?: {
      submitLink?: string;
      input?: number;
      value?: string;
      check?: string;
      label?: string;
    }[];
    choiceOptions?: string;
    formOptions?: {
      playerID: number;
      caption: string;
      mode: number;
      maxNo: number;
      minNo?: number;
      defaultChecked?: number[];
      groupLimits?: Record<string, number>;
    };
  };
  playerPreferences?: {
    manualModeEnabled: boolean;
    accessibleModeEnabled: boolean;
    soundEnabled: boolean;
    chatEnabled: boolean;
    statsEnabled: boolean;
    casterModeEnabled: boolean;
    attackReactionsSkip: boolean;
    defenseReactionsSkip: boolean;
    manualTargetingEnabled: boolean;
    holdPrioritySetting: number;
  };
  playerPrompt?: {
    helpText?: string;
    buttons?: Button[];
  };
  chainLinkSummary?: {
    show?: boolean;
    index?: number;
    view?: 'dialog' | 'sheet' | 'all';
  };
  canPassPhase?: boolean;
  events?: {
    eventType: string;
    eventValue?: string;
  }[];
  gameLobby?: GetLobbyRefreshResponse;
  showModals?: boolean;
  showChatModal?: boolean;
  unreadChatCount?: number;
  landmark?: Card;
  hasPriority?: boolean;
  priorityPlayer?: number;
  isFullRematch?: boolean;
  hasGameEnded?: boolean;
  preventPassPrompt?: string;
  chatEnabled: boolean;
  shufflingPlayerId: number | null;
  isShuffling: boolean;
  addBotDeckPlayerId: number | null;
  addBotDeckCard: string;
  clashRevealP1Card: string;
  clashRevealP2Card: string;
  clashRevealTrigger: number;
  deckPeekCard: string;
  deckPeekIsPlayer: boolean;
  deckPeekTrigger: number;
  heroTransformP1Card: string;
  heroTransformP2Card: string;
  heroTransformTrigger: number;
  arsenalFlipP1Card: string;
  arsenalFlipP2Card: string;
  arsenalFlipTrigger: number;
  arsenalDestroyP1Card: string;
  arsenalDestroyP2Card: string;
  arsenalDestroyTrigger: number;
  equipDestroy: Record<string, { cardNumber: string; id: number }>;
  arsenalFromDeck?: ArsenalFromDeck | null;
  arsenalFromDeckKey?: string;
  cardPitch?: CardPitch | null;
  cardPitchKey?: string;
  deckPut?: DeckPut | null;
  deckPutKey?: string;
  handDraw?: HandDraw | null;
  handDrawKey?: string;
  heroFlip?: HeroFlip | null;
  heroFlipKey?: string;
  riptideSpikes?: RiptideSpikes | null;
  riptideSpikesKey?: string;
  scabskinRoll?: ScabskinRoll | null;
  scabskinRollKey?: string;
  sharpen?: Sharpen | null;
  sharpenKey?: string;
  animQueue?: AnimQueueEntry[];
  damagePopups?: {
    playerOne: Array<{ id: string; amount: number }>;
    playerTwo: Array<{ id: string; amount: number }>;
  };
  healingPopups?: {
    playerOne: Array<{ id: string; amount: number }>;
    playerTwo: Array<{ id: string; amount: number }>;
  };
  actionPointPopups?: {
    playerOne: Array<{ id: string; amount: number }>;
    playerTwo: Array<{ id: string; amount: number }>;
  };
  aiHasInfiniteHP?: boolean;
  practiceDummyWeaponPower?: number;
  opponentInactive?: boolean;
  inactivityDeadline?: number; // Absolute server timestamp (ms) at which the priority player becomes inactive.
  gameDeleteDeadline?: number; // Absolute server timestamp (ms) at which an idle game may be deleted.
  resultPending?: ResultPending;
  serverTimeOffset?: number; // Server clock minus local clock (ms)
  spectatorCameraView?: number; // 1 for player 1 view, 2 for player 2 view
  replayHideOpponentHand?: boolean;
}
