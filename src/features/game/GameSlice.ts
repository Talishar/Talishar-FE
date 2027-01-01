import {
  createAsyncThunk,
  createSlice,
  PayloadAction,
  createSelector,
  current,
  original,
  type Draft
} from '@reduxjs/toolkit';
import {
  preserveIdentities,
  preserveStringArray
} from 'utils/PreserveIdentities';
import InitialGameState from './InitialGameState';
import i18n from 'i18next';
import GameStaticInfo, { AltArt } from '../GameStaticInfo';
import { Card, isAllyCard } from '../Card';
import { linkKeyOf, stacksTogether } from './objectLinks';
import { BACKEND_URL, PROCESS_INPUT, URL_END_POINT } from 'appConstants';
import Button from '../Button';
import GameState, { QueuedHandPlay } from '../GameState';
import Player from '../Player';
import {
  GetLobbyRefresh,
  GetLobbyRefreshResponse
} from 'interface/API/GetLobbyRefresh.php';
import { RootState } from 'app/Store';
import type { AppThunk } from 'app/Store';
import {
  deleteGameAuthKey,
  loadGameAuthKey,
  saveGameAuthKey,
  loadGamePlayerID
} from 'utils/LocalKeyManagement';
import { parseBackendJson } from 'utils/parseBackendResponse';
import { CardStack } from '../../routes/game/components/zones/permanentsZone/PermanentsZone';
import { reportPerformanceMetric } from 'utils/performanceMetrics';
import { areZonesSortedByDefault } from 'routes/game/components/zones/cardListZone/zoneSortPreference';
import { parseArsenalFromDeck, arsenalFromDeckKey } from './arsenalFromDeck';
import { parseDeckPut, deckPutKey } from './deckPut';
import { parseCardPitch, cardPitchKey } from './cardPitch';
import { parseHandDraw, handDrawKey } from './handDraw';
import { parseHeroFlip, heroFlipKey } from './heroFlip';
import { parseRiptideSpikes, riptideSpikesKey } from './riptideSpikes';
import { parseScabskinRoll, scabskinRollKey } from './scabskinRoll';
import { parseSharpen, sharpenKey } from './sharpen';
import { orderAnimQueue, type AnimQueueEntry } from './animQueue';

const CHAT_RE = /<span[^>]*>(.*?):\s<\/span>/;

const isSortableZone = (name?: string): name is string =>
  !!name &&
  /^(Your|Opponent's) (Graveyard|Banish Zone|Deck|Soul|Pitch|Hand)$/.test(name);

const opensSorted = (state: GameState, name?: string): boolean =>
  isSortableZone(name) &&
  (state.cardListZoneSortChoices?.[name] ?? areZonesSortedByDefault());

const sortCardList = (cards: Card[]): Card[] => {
  const isCardBack = (cardNumber: string) =>
    cardNumber.toLowerCase() === 'cardback';
  return [...cards].sort((a, b) => {
    const aBack = isCardBack(a.cardNumber);
    const bBack = isCardBack(b.cardNumber);
    if (aBack && bBack) return 0;
    if (aBack) return 1;
    if (bBack) return -1;
    const aAlly = isAllyCard(a);
    const bAlly = isAllyCard(b);
    if (aAlly !== bAlly) return aAlly ? 1 : -1;
    return b.cardNumber.localeCompare(a.cardNumber);
  });
};

const processInputParams = (gameInfo: GameStaticInfo): URLSearchParams =>
  new URLSearchParams({
    gameName: String(gameInfo.gameID),
    playerID: String(gameInfo.playerID),
    authKey: String(gameInfo.authKey)
  });

const sendProcessInput = async (
  label: string,
  gameInfo: GameStaticInfo,
  queryParams: URLSearchParams,
  extraQuery = ''
): Promise<string> => {
  const startedAt = performance.now();
  const queryURL = `${BACKEND_URL}${URL_END_POINT.PROCESS_INPUT}`;

  let response: Response;
  try {
    response = await fetch(queryURL + queryParams.toString() + extraQuery, {
      method: 'GET',
      headers: {},
      credentials: 'include'
    });
  } catch (e) {
    console.error(
      `[${label}] Network error:`,
      e,
      '| params:',
      Object.fromEntries(queryParams)
    );
    throw e;
  }

  const data = await response.text();
  reportPerformanceMetric({
    name: 'game-action-response',
    value: performance.now() - startedAt
  });
  if (!response.ok || data.startsWith('Invalid')) {
    console.error(
      `[${label}] Backend error:`,
      data,
      '| params:',
      Object.fromEntries(queryParams)
    );
    throw new Error(`${label} failed (HTTP ${response.status}): ${data}`);
  }
  return data;
};

export interface LobbyRefreshError {
  status: number;
  message: string;
  terminal: boolean;
  retryAfterMs?: number;
  aborted?: boolean;
}

const getRetryAfterMs = (response: Response): number | undefined => {
  const value = response.headers.get('Retry-After');
  if (!value) return undefined;

  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);

  const retryAt = Date.parse(value);
  if (Number.isNaN(retryAt)) return undefined;
  return Math.max(0, retryAt - Date.now());
};

const isTerminalLobbyStatus = (status: number): boolean =>
  status === 400 ||
  status === 401 ||
  status === 403 ||
  status === 404 ||
  status === 405 ||
  status === 410;

const isTerminalLegacyLobbyError = (message: string): boolean => {
  const normalized = message.toLowerCase();
  return (
    normalized.includes('does not exist') ||
    normalized.includes('invalid game') ||
    normalized.includes('invalid player') ||
    normalized.includes('authentication') ||
    normalized.includes('method not allowed')
  );
};

export const gameLobby = createAsyncThunk<
  GetLobbyRefreshResponse | undefined,
  {
    game: GameStaticInfo;
    signal: AbortSignal | undefined;
    lastUpdate: number;
  },
  { rejectValue: LobbyRefreshError }
>('gameLobby/getLobby', async (params, { rejectWithValue }) => {
  const queryURL = `${BACKEND_URL}${URL_END_POINT.GET_LOBBY_REFRESH}`;

  const requestBody = {
    gameName: params.game.gameID,
    playerID: params.game.playerID,
    authKey: params.game.authKey,
    lastUpdate: params.lastUpdate
  } as GetLobbyRefresh;

  let response: Response;
  let data: string;
  try {
    response = await fetch(queryURL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      signal: params.signal,
      body: JSON.stringify(requestBody)
    });
    data = (await response.text()).trim();
  } catch (e) {
    return rejectWithValue({
      status: 0,
      message: params.signal?.aborted
        ? i18n.t('GAME_LOBBY.REFRESH_TIMED_OUT')
        : e instanceof Error
        ? e.message
        : i18n.t('GAME_LOBBY.SERVER_UNREACHABLE'),
      terminal: false,
      aborted: params.signal?.aborted
    });
  }

  if (!response.ok) {
    let message = i18n.t('GAME_LOBBY.REFRESH_FAILED_HTTP', {
      status: response.status
    });
    try {
      const errorResponse = JSON.parse(data) as { error?: string };
      if (errorResponse.error) message = errorResponse.error;
    } catch {
      // Cloudflare and proxies may return HTML/plain-text error bodies.
    }
    return rejectWithValue({
      status: response.status,
      message,
      terminal: isTerminalLobbyStatus(response.status),
      retryAfterMs: getRetryAfterMs(response)
    });
  }

  if (data === '0') return;

  const parsedData = parseBackendJson(data) as GetLobbyRefreshResponse & {
    error?: string;
  };
  if (parsedData.error) {
    return rejectWithValue({
      status: 200,
      message: parsedData.error,
      // Keep compatibility during a rolling backend deployment where the
      // old endpoint still returns terminal application errors as HTTP 200.
      terminal: isTerminalLegacyLobbyError(parsedData.error)
    });
  }
  if (Object.keys(parsedData).length === 0) {
    return rejectWithValue({
      status: 502,
      message: i18n.t('GAME_LOBBY.INVALID_RESPONSE'),
      terminal: false
    });
  }
  return parsedData;
});

export const PLAY_STATE_WAIT_MS = 3000;
export const PLAY_IN_FLIGHT_TIMEOUT_MS = 10000;

export const playCard = createAsyncThunk(
  'game/playCard',
  async (
    params: { cardParams: Card; cardIndex?: number },
    { getState, dispatch, requestId }
  ) => {
    const { game } = getState() as { game: GameState };

    const playNo =
      params.cardParams.actionDataOverride != ''
        ? params.cardParams.actionDataOverride
        : params.cardIndex;

    const queryParams = processInputParams(game.gameInfo);
    queryParams.set('mode', String(params.cardParams.action));
    queryParams.set('cardID', String(playNo));

    const inFlightTimeout = setTimeout(
      () => dispatch(expireInFlightPlay(requestId)),
      PLAY_IN_FLIGHT_TIMEOUT_MS
    );
    try {
      await sendProcessInput('playCard', game.gameInfo, queryParams);
    } finally {
      clearTimeout(inFlightTimeout);
    }
    setTimeout(
      () => dispatch(expireAwaitingPlayState(requestId)),
      PLAY_STATE_WAIT_MS
    );
  }
);

export const submitButton = createAsyncThunk(
  'game/submitButton',
  async (params: { button: Button }, { getState }) => {
    const { game } = getState() as { game: GameState };

    const queryParams = processInputParams(game.gameInfo);
    queryParams.set('mode', String(params.button.mode ?? ''));
    if (params.button.buttonInput !== undefined)
      queryParams.set('buttonInput', String(params.button.buttonInput));
    if (params.button.inputText !== undefined)
      queryParams.set('inputText', String(params.button.inputText));
    if (params.button.cardID !== undefined)
      queryParams.set('cardID', String(params.button.cardID));
    if (params.button.numMode !== undefined)
      queryParams.set('numMode', String(params.button.numMode));

    const response = await sendProcessInput(
      'submitButton',
      game.gameInfo,
      queryParams
    );
    return params.button.mode === PROCESS_INPUT.CREATE_REPLAY ||
      params.button.mode === PROCESS_INPUT.SAVE_SNAPSHOT ||
      params.button.mode === PROCESS_INPUT.REPORT_PLAYER
      ? response
      : undefined;
  }
);

export const submitMultiButton = createAsyncThunk(
  'game/submitMultiButton',
  async (params: { mode?: number; extraParams: string }, { getState }) => {
    if (params.mode === undefined) return;
    const { game } = getState() as { game: GameState };

    const queryParams = processInputParams(game.gameInfo);
    queryParams.set('mode', String(params.mode));

    await sendProcessInput(
      'submitMultiButton',
      game.gameInfo,
      queryParams,
      params.extraParams
    );
  }
);

const STICKY_PLAYER_FIELDS = [
  'Name',
  'isPatron',
  'isContributor',
  'isPvtVoidPatron',
  'metafyTiers'
] as const;

const FALLBACK_GAME_INFO_FIELDS = [
  'gameGUID',
  'isPrivate',
  'isReplay',
  'isOpponentAI',
  'gameFormat',
  'deckLink',
  'canCustomizeDeck',
  'deckCardBackId',
  'deckPlaymatId',
  'yourHeroCardNumber',
  'opponentHeroCardNumber'
] as const;

const mergePlayer = (prev: Player, incoming: Player | undefined): Player => {
  const merged = { ...prev, ...incoming };
  for (const field of STICKY_PLAYER_FIELDS) {
    if (prev[field] !== undefined) {
      (merged[field] as Player[typeof field]) = prev[field];
    }
  }
  return preserveIdentities(prev, merged);
};

const hasUniqueId = (card: Card): boolean =>
  !!card.uniqueId && card.uniqueId !== '-';

function restoreHandCards(
  state: Draft<GameState>,
  removals: { card: Card; index: number }[]
): void {
  if (removals.length === 0) return;
  const hand = state.playerOne.Hand ?? [];
  for (const { card, index } of [...removals].sort(
    (a, b) => a.index - b.index
  )) {
    hand.splice(Math.min(index, hand.length), 0, card);
  }
  state.playerOne.Hand = hand;
}

function restorableQueuedHandPlays(state: Draft<GameState>): QueuedHandPlay[] {
  return (state.queuedHandPlays ?? []).filter((entry) => !entry.missing);
}

function returnQueuedHandPlays(state: Draft<GameState>): void {
  if (!state.queuedHandPlays || state.queuedHandPlays.length === 0) return;
  restoreHandCards(state, restorableQueuedHandPlays(state));
  state.queuedHandPlays = [];
}

function serverHandIndex(state: Draft<GameState>, handIndex: number): number {
  const removedIndices = [
    ...(state.pendingHandRemoval ? [state.pendingHandRemoval] : []),
    ...restorableQueuedHandPlays(state)
  ]
    .map((removal) => removal.index)
    .sort((a, b) => a - b);
  let index = handIndex;
  for (const removedIndex of removedIndices) {
    if (removedIndex <= index) index++;
  }
  return index;
}

function releaseLandedPlay(state: Draft<GameState>, payload: GameState): void {
  const inFlight = state.inFlightPlay;
  if (!inFlight) return;
  const incomingHand = payload.playerOne?.Hand ?? [];
  if (
    !inFlight.uniqueId ||
    !incomingHand.some((card) => card.uniqueId === inFlight.uniqueId)
  ) {
    state.inFlightPlay = undefined;
  }
}

function hideQueuedHandPlays(state: Draft<GameState>): void {
  const queue = state.queuedHandPlays;
  if (!queue || queue.length === 0) return;
  const hand = state.playerOne.Hand ?? [];
  const hiddenIndices = new Set<number>();
  for (const entry of queue) {
    const index = hand.findIndex(
      (card) => card.uniqueId === entry.card.uniqueId
    );
    if (index === -1) {
      entry.missing = true;
      continue;
    }
    entry.card = hand[index];
    entry.index = index;
    entry.missing = false;
    hiddenIndices.add(index);
  }
  if (hiddenIndices.size > 0) {
    state.playerOne.Hand = hand.filter((_, index) => !hiddenIndices.has(index));
  }
}

function syncGraveyardListGems(state: Draft<GameState>): void {
  const focus = state.cardListFocus;
  if (focus?.name !== 'Your Graveyard' || !focus.cardList) return;
  const liveGems = new Map<string, Card['gem']>();
  for (const card of state.playerOne.Graveyard ?? []) {
    if (card.zone === 'GY') {
      liveGems.set(`${card.cardNumber}:${card.actionDataOverride}`, card.gem);
    }
  }
  if (liveGems.size === 0) return;
  for (const list of [focus.cardList, focus.originalCardList]) {
    for (const card of list ?? []) {
      const gem = liveGems.get(`${card.cardNumber}:${card.actionDataOverride}`);
      if (gem !== undefined && card.gem !== gem) card.gem = gem;
    }
  }
}

function mergeReceivedGameState(
  state: Draft<GameState>,
  prevGame: GameState,
  payload: GameState
): void {
  state.isUpdateInProgress = false;
  state.isPlayerInputInProgress = false;
  state.pendingHandRemoval = undefined;
  state.sentPitch = undefined;
  if (state.isAwaitingPlayState) state.isAwaitingPlayState = false;
  if (state.buttonInput === 'awaiting') state.buttonInput = undefined;
  releaseLandedPlay(state, payload);
  state.isFullRematch = payload.isFullRematch ?? false;
  const incomingTurnPhase = payload.turnPhase?.turnPhase;
  if (incomingTurnPhase === 'OVER') {
    state.hasGameEnded = true;
  } else if (incomingTurnPhase !== undefined && incomingTurnPhase !== 'YESNO') {
    state.hasGameEnded = false;
  }

  state.playerOne = mergePlayer(prevGame.playerOne, payload.playerOne);
  hideQueuedHandPlays(state);
  state.playerTwo = mergePlayer(prevGame.playerTwo, payload.playerTwo);
  syncGraveyardListGems(state);

  state.activeChainLink = preserveIdentities(
    prevGame.activeChainLink,
    payload.activeChainLink
  );
  state.activeLayers = preserveIdentities(
    prevGame.activeLayers,
    payload.activeLayers
  );
  state.oldCombatChain = preserveIdentities(
    prevGame.oldCombatChain,
    payload.oldCombatChain
  );

  if (!state.showChatModal) {
    const prevChatLog = state.chatLog ?? [];
    let prevLen = 0;
    for (let i = 0; i < prevChatLog.length; i++) {
      if (prevChatLog[i].length > 0) prevLen++;
    }
    const incoming = payload.chatLog ?? [];
    if (prevLen > 0) {
      let nonEmptySeen = 0;
      let newPlayerChats = 0;
      for (let i = 0; i < incoming.length; i++) {
        const message = incoming[i];
        if (message.length === 0) continue;
        nonEmptySeen++;
        if (nonEmptySeen > prevLen && CHAT_RE.test(message)) newPlayerChats++;
      }
      if (newPlayerChats > 0) {
        state.unreadChatCount = (state.unreadChatCount ?? 0) + newPlayerChats;
      }
    }
  }

  state.chatLog = preserveStringArray(prevGame.chatLog, payload.chatLog);
  state.opponentIsTyping = payload.opponentIsTyping ?? false;
  state.opponentPresence = payload.opponentPresence ?? null;
  state.amIActivePlayer = payload.amIActivePlayer;
  state.turnPlayer = payload.turnPlayer;
  state.otherPlayer = payload.otherPlayer;
  state.turnPhase = preserveIdentities(prevGame.turnPhase, payload.turnPhase);
  state.playerInputPopUp = preserveIdentities(
    prevGame.playerInputPopUp,
    payload.playerInputPopUp
  );

  const newLastPlayed = preserveIdentities(
    prevGame.gameDynamicInfo.lastPlayed,
    payload.gameDynamicInfo.lastPlayed
  );
  state.gameDynamicInfo.lastPlayed = newLastPlayed;
  if (
    newLastPlayed &&
    newLastPlayed.cardNumber !== 'CardBack' &&
    !newLastPlayed.cardNumber.startsWith('CB')
  ) {
    const prev = state.gameDynamicInfo.recentlyPlayed ?? [];
    if (prev[0]?.cardNumber !== newLastPlayed.cardNumber) {
      state.gameDynamicInfo.recentlyPlayed = [newLastPlayed, ...prev].slice(
        0,
        10
      );
    }
  }
  state.gameDynamicInfo.lastUpdate = payload.gameDynamicInfo.lastUpdate;
  state.gameDynamicInfo.turnNo = payload.gameDynamicInfo.turnNo;
  state.gameDynamicInfo.clock = payload.gameDynamicInfo.clock;
  state.gameDynamicInfo.spectatorCount =
    payload.gameDynamicInfo.spectatorCount ?? 0;
  state.gameDynamicInfo.spectatorNames = preserveIdentities(
    prevGame.gameDynamicInfo.spectatorNames,
    payload.gameDynamicInfo.spectatorNames ?? []
  );
  state.gameDynamicInfo.playerInventory = preserveIdentities(
    prevGame.gameDynamicInfo.playerInventory,
    payload.gameDynamicInfo.playerInventory
  );

  state.hasPriority = payload.hasPriority;
  state.priorityPlayer = payload.priorityPlayer;
  state.chatEnabled = payload.chatEnabled;
  state.playerPrompt = preserveIdentities(
    prevGame.playerPrompt,
    payload.playerPrompt
  );
  state.canPassPhase = payload.canPassPhase;
  // events deliberately NOT identity-preserved: identical consecutive
  // event arrays are distinct occurrences (e.g. the same animation twice)
  state.events = payload.events;
  const started: AnimQueueEntry[] = [];
  const deckKey = arsenalFromDeckKey(payload);
  if (deckKey === undefined) {
    state.arsenalFromDeckKey = undefined;
  } else if (deckKey !== prevGame.arsenalFromDeckKey) {
    state.arsenalFromDeck = parseArsenalFromDeck(
      payload,
      prevGame.arsenalFromDeck?.id ?? 0
    );
    state.arsenalFromDeckKey = deckKey;
    if (state.arsenalFromDeck)
      started.push({ slot: 'arsenalFromDeck', id: state.arsenalFromDeck.id });
  }
  const pitchKey = cardPitchKey(payload);
  if (pitchKey === undefined) {
    state.cardPitchKey = undefined;
  } else if (pitchKey !== prevGame.cardPitchKey) {
    state.cardPitch = parseCardPitch(payload, prevGame.cardPitch?.id ?? 0);
    state.cardPitchKey = pitchKey;
    if (state.cardPitch)
      started.push({ slot: 'cardPitch', id: state.cardPitch.id });
  }
  const putKey = deckPutKey(payload);
  if (putKey === undefined) {
    state.deckPutKey = undefined;
  } else if (putKey !== prevGame.deckPutKey) {
    state.deckPut = parseDeckPut(payload, prevGame.deckPut?.id ?? 0);
    state.deckPutKey = putKey;
    if (state.deckPut) started.push({ slot: 'deckPut', id: state.deckPut.id });
  }
  const drawKey = handDrawKey(payload);
  if (drawKey === undefined) {
    state.handDrawKey = undefined;
  } else if (drawKey !== prevGame.handDrawKey) {
    state.handDraw = parseHandDraw(
      payload,
      prevGame.handDraw?.id ?? 0,
      state.gameInfo.playerID
    );
    state.handDrawKey = drawKey;
    if (state.handDraw)
      started.push({ slot: 'handDraw', id: state.handDraw.id });
  }
  const flipKey = heroFlipKey(payload);
  if (flipKey === undefined) {
    state.heroFlipKey = undefined;
  } else if (flipKey !== prevGame.heroFlipKey) {
    state.heroFlip = parseHeroFlip(payload, prevGame.heroFlip?.id ?? 0);
    state.heroFlipKey = flipKey;
    if (state.heroFlip)
      started.push({ slot: 'heroFlip', id: state.heroFlip.id });
  }
  const spikesKey = riptideSpikesKey(payload);
  if (spikesKey === undefined) {
    state.riptideSpikesKey = undefined;
  } else if (spikesKey !== prevGame.riptideSpikesKey) {
    state.riptideSpikes = parseRiptideSpikes(
      payload,
      prevGame.riptideSpikes?.id ?? 0
    );
    state.riptideSpikesKey = spikesKey;
    if (state.riptideSpikes)
      started.push({ slot: 'riptideSpikes', id: state.riptideSpikes.id });
  }
  const rollKey = scabskinRollKey(payload);
  if (rollKey === undefined) {
    state.scabskinRollKey = undefined;
  } else if (rollKey !== prevGame.scabskinRollKey) {
    state.scabskinRoll = parseScabskinRoll(
      payload,
      prevGame.scabskinRoll?.id ?? 0
    );
    state.scabskinRollKey = rollKey;
    if (state.scabskinRoll)
      started.push({ slot: 'scabskinRoll', id: state.scabskinRoll.id });
  }
  const sharpKey = sharpenKey(payload);
  if (sharpKey === undefined) {
    state.sharpenKey = undefined;
  } else if (sharpKey !== prevGame.sharpenKey) {
    state.sharpen = parseSharpen(payload, prevGame.sharpen?.id ?? 0);
    state.sharpenKey = sharpKey;
    if (state.sharpen) started.push({ slot: 'sharpen', id: state.sharpen.id });
  }
  if (started.length) state.animQueue = orderAnimQueue(payload.events, started);
  state.landmark = preserveIdentities(prevGame.landmark, payload.landmark);

  for (const field of FALLBACK_GAME_INFO_FIELDS) {
    const incoming = payload.gameInfo[field];
    if (incoming !== undefined && incoming !== null) {
      (state.gameInfo[field] as GameStaticInfo[typeof field]) = incoming;
    }
  }
  state.gameInfo.altArts = preserveIdentities(
    prevGame.gameInfo.altArts,
    payload.gameInfo.altArts ?? prevGame.gameInfo.altArts
  );
  state.gameInfo.opponentAltArts = preserveIdentities(
    prevGame.gameInfo.opponentAltArts,
    payload.gameInfo.opponentAltArts ?? prevGame.gameInfo.opponentAltArts
  );

  state.aiHasInfiniteHP = payload.aiHasInfiniteHP ?? false;
  state.practiceDummyWeaponPower = payload.practiceDummyWeaponPower ?? 4;
  state.opponentInactive = payload.opponentInactive ?? false;
  state.inactivityDeadline = payload.inactivityDeadline;
  state.gameDeleteDeadline = payload.gameDeleteDeadline;
  state.resultPending = payload.resultPending;
  state.serverTimeOffset = payload.serverTimeOffset;
  state.preventPassPrompt = payload.preventPassPrompt;
}

type PopupStateKey = 'damagePopups' | 'healingPopups' | 'actionPointPopups';
type FloatingPopup = { id: string; amount: number };

//Damage, healing and action point popups
const createPopupReducers = (key: PopupStateKey) => ({
  add: {
    reducer: (
      state: Draft<GameState>,
      action: PayloadAction<{ isPlayer: boolean; amount: number; id: string }>
    ) => {
      const popups = (state[key] ??= { playerOne: [], playerTwo: [] });
      const side = action.payload.isPlayer ? 'playerOne' : 'playerTwo';
      popups[side].push({
        id: action.payload.id,
        amount: action.payload.amount
      });
    },
    prepare: (payload: { isPlayer: boolean; amount: number }) => ({
      payload: { ...payload, id: `${Date.now()}-${Math.random()}` }
    })
  },
  remove: (
    state: Draft<GameState>,
    action: PayloadAction<{ isPlayer: boolean; id: string }>
  ) => {
    const popups = state[key];
    if (!popups) return;
    const side = action.payload.isPlayer ? 'playerOne' : 'playerTwo';
    popups[side] = popups[side].filter(
      (popup: FloatingPopup) => popup.id !== action.payload.id
    );
  }
});

const damagePopupReducers = createPopupReducers('damagePopups');
const healingPopupReducers = createPopupReducers('healingPopups');
const actionPointPopupReducers = createPopupReducers('actionPointPopups');

type RevealKind =
  | 'clashReveal'
  | 'heroTransform'
  | 'arsenalFlip'
  | 'arsenalDestroy';

type RevealPayload = { playerId: number | null; cardNumber: string };

const createRevealReducer =
  (kind: RevealKind) =>
  (state: Draft<GameState>, action: PayloadAction<RevealPayload>) => {
    const p1Card = `${kind}P1Card` as const;
    const p2Card = `${kind}P2Card` as const;

    if (action.payload.playerId === null) {
      state[p1Card] = '';
      state[p2Card] = '';
      return;
    }

    state[action.payload.playerId === 1 ? p1Card : p2Card] =
      action.payload.cardNumber;
    state[`${kind}Trigger` as const] += 1;
  };

export const gameSlice = createSlice({
  name: 'game',
  initialState: InitialGameState,
  // The `reducers` field lets us define reducers and generate associated actions
  reducers: {
    setPopUp: (
      state,
      action: PayloadAction<{
        cardNumber: string;
        xCoord?: number;
        yCoord?: number;
        isOpponent?: boolean;
      }>
    ) => {
      state.popup = {
        popupOn: true,
        xCoord: action.payload.xCoord,
        yCoord: action.payload.yCoord,
        popupCard: { cardNumber: action.payload.cardNumber },
        isOpponent: action.payload.isOpponent
      };
    },
    clearPopUp: (state) => {
      state.popup = { popupOn: false, popupCard: undefined };
    },
    setPlayCardMessage: (state) => {
      state.playCardMessage = {
        popUpOn: true,
        message: i18n.t('GAME.RELEASE_TO_PLAY')
      };
    },
    clearPlayCardMessage: (state) => {
      state.playCardMessage = { popUpOn: false };
    },
    setCardListFocus: (
      state,
      action: PayloadAction<{
        cardList?: Card[];
        name?: string;
      }>
    ) => {
      const isSorted = opensSorted(state, action.payload.name);
      state.cardListFocus = {
        active: true,
        cardList:
          isSorted && action.payload.cardList
            ? sortCardList(action.payload.cardList)
            : action.payload.cardList,
        originalCardList: action.payload.cardList,
        name: action.payload.name,
        apiCall: false,
        isSorted
      };
    },
    setCardListLoadFocus: (
      state,
      action: PayloadAction<{
        name?: string;
        query?: string;
      }>
    ) => {
      state.cardListFocus = {
        active: true,
        name: action.payload.name,
        apiQuery: action.payload.query,
        apiCall: true,
        isSorted: opensSorted(state, action.payload.name)
      };
    },
    clearCardListFocus: (state) => {
      state.cardListFocus = undefined;
    },
    toggleCardListSort: (state) => {
      if (state.cardListFocus && state.cardListFocus.cardList) {
        // If originalCardList doesn't exist, set it now (for API-based popups)
        if (!state.cardListFocus.originalCardList) {
          state.cardListFocus.originalCardList = state.cardListFocus.cardList;
        }

        const isSorted = state.cardListFocus.isSorted;
        const zoneName = state.cardListFocus.name;
        if (isSorted) {
          // Revert to original order
          state.cardListFocus.cardList = state.cardListFocus.originalCardList;
          state.cardListFocus.isSorted = false;
          if (isSortableZone(zoneName)) {
            (state.cardListZoneSortChoices ??= {})[zoneName] = false;
          }
        } else {
          // Sort the cards
          state.cardListFocus.cardList = sortCardList(
            state.cardListFocus.cardList
          );
          state.cardListFocus.isSorted = true;
          if (isSortableZone(zoneName)) {
            (state.cardListZoneSortChoices ??= {})[zoneName] = true;
          }
        }
      }
    },
    addDamagePopup: damagePopupReducers.add,
    removeDamagePopup: damagePopupReducers.remove,
    addHealingPopup: healingPopupReducers.add,
    removeHealingPopup: healingPopupReducers.remove,
    addActionPointPopup: actionPointPopupReducers.add,
    removeActionPointPopup: actionPointPopupReducers.remove,
    openOptionsMenu: (state) => {
      state.optionsMenu = { active: true };
    },
    closeOptionsMenu: (state) => {
      state.optionsMenu = { active: false };
    },
    openInventory: (state) => {
      state.inventoryOpen = true;
    },
    closeInventory: (state) => {
      state.inventoryOpen = false;
    },
    // sets game information if any
    setGameStart: (
      state,
      action: PayloadAction<{
        playerID: number;
        gameID: number;
        authKey: string;
        username?: string;
        bazaarDeckId?: string;
      }>
    ) => {
      state.isFullRematch = false;
      state.hasGameEnded = false;
      const previousGameID = state.gameInfo.gameID;
      const newGameID =
        typeof action.payload.gameID === 'string'
          ? parseInt(action.payload.gameID)
          : action.payload.gameID;

      // Check if this is a NEW game or a RECONNECTION to the same game
      const isNewGame = previousGameID !== newGameID;

      if (isNewGame) {
        state.opponentInactive = false;
        state.inactivityDeadline = undefined;
        state.gameDeleteDeadline = undefined;
        state.resultPending = undefined;
        state.serverTimeOffset = undefined;
      }

      // Always update gameID
      state.gameInfo.gameID = newGameID;

      // Handle playerID
      if (isNewGame) {
        // NEW GAME: Always use provided playerID from action, never use storage
        state.gameInfo.playerID = action.payload.playerID;
      } else {
        // RECONNECTION to same game: Keep existing playerID if valid, else try storage, finally use provided
        if (state.gameInfo.playerID && state.gameInfo.playerID !== 0) {
          // Keep existing playerID
        } else {
          const storedPlayerID = loadGamePlayerID(newGameID);
          state.gameInfo.playerID =
            storedPlayerID > 0 && storedPlayerID !== 3
              ? storedPlayerID
              : action.payload.playerID;
        }
      }

      // Handle authKey
      if (isNewGame) {
        // NEW GAME: Always use provided authKey if available, never use old storage
        // Clear any stale authKey from previous game
        if (previousGameID > 0) {
          deleteGameAuthKey(previousGameID);
        }

        if (state.gameInfo.playerID === 3) {
          state.gameInfo.authKey = 'spectator';
        } else if (action.payload.authKey !== '') {
          // Save new authKey to storage with username
          saveGameAuthKey(
            newGameID,
            action.payload.authKey,
            state.gameInfo.playerID,
            action.payload.username
          );
          state.gameInfo.authKey = action.payload.authKey;
        } else {
          // No authKey provided for new game (shouldn't happen, but handle gracefully)
          state.gameInfo.authKey = '';
        }
      } else {
        // RECONNECTION to same game: Prefer provided authKey, fall back to stored/existing
        if (action.payload.authKey !== '') {
          // Update with fresh authKey from server with username
          saveGameAuthKey(
            newGameID,
            action.payload.authKey,
            state.gameInfo.playerID,
            action.payload.username
          );
          state.gameInfo.authKey = action.payload.authKey;
        } else if (!state.gameInfo.authKey || state.gameInfo.authKey === '') {
          // Try to load from storage if we don't have one
          if (state.gameInfo.playerID === 3) {
            state.gameInfo.authKey = 'spectator';
          } else {
            const storedAuthKey = loadGameAuthKey(newGameID);
            state.gameInfo.authKey = storedAuthKey || '';
          }
        }
        // else: keep existing authKey
      }

      state.gameDynamicInfo.lastUpdate = 0;
      state.playerOne = {};
      state.playerTwo = {};
      state.activeLayers = undefined;
      state.activeChainLink = undefined;

      if (isNewGame) {
        state.gameLobby = undefined;
        state.isUpdateInProgress = false;
        state.gameInfo.bazaarDeckId = action.payload.bazaarDeckId ?? undefined;
        // Clear recently played history from previous game
        state.gameDynamicInfo.recentlyPlayed = [];
        state.cardListZoneSortChoices = undefined;
        state.arsenalFromDeck = null;
        state.arsenalFromDeckKey = undefined;
        state.cardPitch = null;
        state.cardPitchKey = undefined;
        state.deckPut = null;
        state.deckPutKey = undefined;
        state.handDraw = null;
        state.handDrawKey = undefined;
        state.heroFlip = null;
        state.heroFlipKey = undefined;
        state.riptideSpikes = null;
        state.riptideSpikesKey = undefined;
        state.scabskinRoll = null;
        state.scabskinRollKey = undefined;
        state.sharpen = null;
        state.sharpenKey = undefined;
        state.animQueue = undefined;
      }

      return state;
    },
    setRecoveredAuthKey: (
      state,
      action: PayloadAction<{
        authKey: string;
        playerID?: number;
        username?: string;
      }>
    ) => {
      const { authKey, playerID, username } = action.payload;
      if (!authKey) return state;
      const seat = playerID ?? state.gameInfo.playerID;
      if (seat !== 1 && seat !== 2) return state;
      if (
        state.gameInfo.authKey === authKey &&
        state.gameInfo.playerID === seat
      )
        return state;
      state.gameInfo.playerID = seat;
      if (state.gameInfo.gameID > 0) {
        saveGameAuthKey(state.gameInfo.gameID, authKey, seat, username);
      }
      state.gameInfo.authKey = authKey;
      return state;
    },
    // for main menu, zero out all active game info.
    clearGameInfo: (state) => {
      // Only delete auth key if we have a valid game ID
      if (state.gameInfo.gameID > 0) {
        deleteGameAuthKey(state.gameInfo.gameID);
      }
      state.gameInfo.gameID = 0;
      state.gameInfo.playerID = 0;
      state.gameInfo.authKey = '';
      state.gameDynamicInfo.lastUpdate = 0;
      state.cardListZoneSortChoices = undefined;
      return state;
    },
    setSpectatorCameraView: (state, action: PayloadAction<number>) => {
      state.spectatorCameraView = action.payload;
    },
    setReplayHideOpponentHand: (state, action: PayloadAction<boolean>) => {
      state.replayHideOpponentHand = action.payload;
    },
    removeCardFromHand: (state, action: PayloadAction<{ card: Card }>) => {
      state.playerOne.Hand = state.playerOne?.Hand?.filter(
        (cardObj) =>
          cardObj.actionDataOverride != action.payload.card.actionDataOverride
      );
    },
    removeHandCard: (state, action: PayloadAction<{ card: Card }>) => {
      const hand = state.playerOne?.Hand;
      if (!hand) return;
      const { card } = action.payload;
      const index =
        card.uniqueId && card.uniqueId !== '-'
          ? hand.findIndex((cardObj) => cardObj.uniqueId === card.uniqueId)
          : hand.findIndex(
              (cardObj) =>
                cardObj.actionDataOverride == card.actionDataOverride &&
                cardObj.cardNumber === card.cardNumber
            );
      if (index === -1) return;
      const [removed] = hand.splice(index, 1);
      state.pendingHandRemoval = { card: removed, index };
    },
    queueHandPlay: (state, action: PayloadAction<{ card: Card }>) => {
      const hand = state.playerOne?.Hand;
      if (!hand) return;
      const { card } = action.payload;
      const handIndex = hand.findIndex(
        (cardObj) => cardObj.uniqueId === card.uniqueId
      );
      if (handIndex === -1) return;
      const index = serverHandIndex(state, handIndex);
      const [removed] = hand.splice(handIndex, 1);
      state.queuedHandPlays = [
        ...(state.queuedHandPlays ?? []),
        {
          card: removed,
          index,
          mode: card.action,
          ...(state.turnPhase?.turnPhase === 'P'
            ? { pitchCost: state.playerOne.PitchCost }
            : {})
        }
      ];
    },
    sendQueuedHandPlay: (state) => {
      const head = state.queuedHandPlays?.shift();
      if (!head) return;
      state.pendingHandRemoval = { card: head.card, index: head.index };
    },
    dropQueuedHandPlay: (state) => {
      const head = state.queuedHandPlays?.shift();
      if (!head || head.missing) return;
      const hand = state.playerOne.Hand ?? [];
      hand.splice(Math.min(head.index, hand.length), 0, head.card);
      state.playerOne.Hand = hand;
    },
    expireInFlightPlay: (state, action: PayloadAction<string>) => {
      if (state.inFlightPlay?.requestId !== action.payload) return;
      state.inFlightPlay = undefined;
      const hungIndex = state.pendingHandRemoval?.index;
      restoreHandCards(
        state,
        restorableQueuedHandPlays(state).map((entry) =>
          hungIndex !== undefined && entry.index > hungIndex
            ? { ...entry, index: entry.index - 1 }
            : entry
        )
      );
      state.queuedHandPlays = [];
    },
    expireAwaitingPlayState: (state, action: PayloadAction<string>) => {
      if (
        !state.isAwaitingPlayState ||
        state.awaitingPlayRequestId !== action.payload
      ) {
        return;
      }
      state.isAwaitingPlayState = false;
      returnQueuedHandPlays(state);
    },
    showChainLinkSummary: (
      state,
      action: PayloadAction<{
        chainLink?: number;
        view?: 'dialog' | 'sheet' | 'all';
      }>
    ) => {
      state.chainLinkSummary = {
        show: true,
        index: action?.payload.chainLink ?? -1,
        view: action?.payload.view ?? 'dialog'
      };
    },
    hideChainLinkSummary: (state) => {
      state.chainLinkSummary = {};
    },
    setIsUpdateInProgressFalse: (state) => {
      state.isUpdateInProgress = false;
    },
    hideActiveLayer: (state) => {
      state.activeLayers = { ...state.activeLayers, active: false };
    },
    showActiveLayer: (state) => {
      state.activeLayers = { ...state.activeLayers, active: true };
    },
    clearGetLobbyRefresh: (state) => {
      state.gameLobby = undefined;
      state.gameDynamicInfo.lastUpdate = 0;
    },
    toggleShowModals: (state) => {
      state.showModals = !state.showModals;
    },
    toggleChatModal: (state) => {
      state.showChatModal = !state.showChatModal;
      if (state.showChatModal) {
        state.unreadChatCount = 0;
      }
    },
    enableModals: (state) => {
      state.showModals = true;
    },
    setHeroInfo: (
      state,
      action: PayloadAction<{
        heroName?: string;
        yourHeroCardNumber?: string;
        opponentHeroName?: string;
        opponentHeroCardNumber?: string;
      }>
    ) => {
      if (action.payload.heroName !== undefined) {
        state.gameInfo.heroName = action.payload.heroName;
      }
      if (action.payload.yourHeroCardNumber !== undefined) {
        state.gameInfo.yourHeroCardNumber = action.payload.yourHeroCardNumber;
      }
      if (action.payload.opponentHeroName !== undefined) {
        state.gameInfo.opponentHeroName = action.payload.opponentHeroName;
      }
      if (action.payload.opponentHeroCardNumber !== undefined) {
        state.gameInfo.opponentHeroCardNumber =
          action.payload.opponentHeroCardNumber;
      }
    },
    markHeroIntroAsShown: (state) => {
      state.gameInfo.hasShownHeroIntro = true;
    },
    restoreGameInfo: (state, action: PayloadAction<GameStaticInfo>) => {
      state.gameInfo = action.payload;
    },
    setLobbyAltArts: (state, action: PayloadAction<AltArt[]>) => {
      state.gameInfo.altArts = action.payload;
    },
    setDeckCosmetics: (
      state,
      action: PayloadAction<{
        cardBackId: string;
        playmatId: string;
        cardBack: string;
        playmat: string;
      }>
    ) => {
      state.gameInfo.deckCardBackId = action.payload.cardBackId;
      state.gameInfo.deckPlaymatId = action.payload.playmatId;
      state.playerOne.Playmat = action.payload.playmat;
      if (state.playerOne.CardBack) {
        state.playerOne.CardBack.cardNumber = action.payload.cardBack;
      } else {
        state.playerOne.CardBack = { cardNumber: action.payload.cardBack };
      }
    },
    disableModals: (state) => {
      state.showModals = false;
    },
    setShuffling: (
      state,
      action: PayloadAction<{ playerId: number | null; isShuffling: boolean }>
    ) => {
      state.shufflingPlayerId = action.payload.playerId;
      state.isShuffling = action.payload.isShuffling;
    },
    setAddBotDeck: (
      state,
      action: PayloadAction<{ playerId: number | null; cardNumber: string }>
    ) => {
      state.addBotDeckPlayerId = action.payload.playerId;
      state.addBotDeckCard = action.payload.cardNumber;
    },
    setClashReveal: createRevealReducer('clashReveal'),
    setDeckPeek: (
      state,
      action: PayloadAction<{ cardNumber: string; isPlayer?: boolean }>
    ) => {
      state.deckPeekCard = action.payload.cardNumber;
      if (!action.payload.cardNumber) return;
      state.deckPeekIsPlayer = action.payload.isPlayer ?? true;
      state.deckPeekTrigger += 1;
    },
    setHeroTransform: createRevealReducer('heroTransform'),
    setArsenalFlip: createRevealReducer('arsenalFlip'),
    setArsenalDestroy: createRevealReducer('arsenalDestroy'),
    landArsenalFromDeck: (
      state,
      action: PayloadAction<{ id: number; uniqueIds: string[] }>
    ) => {
      if (state.arsenalFromDeck?.id !== action.payload.id) return;
      const flights = state.arsenalFromDeck.flights.filter(
        (f) => !action.payload.uniqueIds.includes(f.uniqueId)
      );
      state.arsenalFromDeck = flights.length
        ? { ...state.arsenalFromDeck, flights }
        : null;
    },
    landCardPitch: (
      state,
      action: PayloadAction<{ id: number; keys: string[] }>
    ) => {
      if (state.cardPitch?.id !== action.payload.id) return;
      const flights = state.cardPitch.flights.filter(
        (f) => !action.payload.keys.includes(f.key)
      );
      state.cardPitch = flights.length ? { ...state.cardPitch, flights } : null;
    },
    landDeckPut: (
      state,
      action: PayloadAction<{ id: number; keys: string[] }>
    ) => {
      if (state.deckPut?.id !== action.payload.id) return;
      const flights = state.deckPut.flights.filter(
        (f) => !action.payload.keys.includes(f.key)
      );
      state.deckPut = flights.length ? { ...state.deckPut, flights } : null;
    },
    landHandDraw: (
      state,
      action: PayloadAction<{ id: number; keys: string[] }>
    ) => {
      if (state.handDraw?.id !== action.payload.id) return;
      const flights = state.handDraw.flights.filter(
        (f) => !action.payload.keys.includes(f.key)
      );
      state.handDraw = flights.length ? { ...state.handDraw, flights } : null;
    },
    landHeroFlip: (state, action: PayloadAction<{ id: number }>) => {
      if (state.heroFlip?.id === action.payload.id) state.heroFlip = null;
    },
    landRiptideSpikes: (state, action: PayloadAction<{ id: number }>) => {
      if (state.riptideSpikes?.id === action.payload.id)
        state.riptideSpikes = null;
    },
    landScabskinRoll: (state, action: PayloadAction<{ id: number }>) => {
      if (state.scabskinRoll?.id === action.payload.id)
        state.scabskinRoll = null;
    },
    landSharpen: (state, action: PayloadAction<{ id: number }>) => {
      if (state.sharpen?.id === action.payload.id) state.sharpen = null;
    },
    setEquipDestroy: (
      state,
      action: PayloadAction<{
        playerId: number;
        cardNumber: string;
        slot: string;
        id: number;
      }>
    ) => {
      const slots = (state.equipDestroy ??= {});
      slots[`${action.payload.playerId}:${action.payload.slot}`] = {
        cardNumber: action.payload.cardNumber,
        id: action.payload.id
      };
    },
    clearEquipDestroy: (
      state,
      action: PayloadAction<{ playerId: number; slot: string; id: number }>
    ) => {
      const slots = state.equipDestroy;
      if (!slots) return;
      const key = `${action.payload.playerId}:${action.payload.slot}`;
      // A newer destroy in the same slot owns the animation now, leave it alone.
      if (slots[key]?.id === action.payload.id) delete slots[key];
    },
    setReplayStart: (
      state,
      action: PayloadAction<{
        playerID: number;
        gameID: number;
        authKey: string;
        username?: string;
        replayNumber?: number;
      }>
    ) => {
      state.isFullRematch = false;
      state.hasGameEnded = false;
      state.gameInfo.gameID = action.payload.gameID;
      state.gameInfo.isReplay = true;
      if (action.payload.replayNumber !== undefined) {
        state.gameInfo.replayNumber = action.payload.replayNumber;
      }
      state.gameInfo.playerID = state.gameInfo.playerID
        ? state.gameInfo.playerID
        : action.payload.playerID;
      //If We don't currently have an Auth Key
      if (!state.gameInfo.authKey) {
        //And the payload is giving us an auth key
        if (state.gameInfo.playerID == 3) state.gameInfo.authKey = 'spectator';
        else if (action.payload.authKey !== '') {
          saveGameAuthKey(
            action.payload.gameID,
            action.payload.authKey,
            action.payload.playerID,
            action.payload.username
          );
          state.gameInfo.authKey = action.payload.authKey;
        }
        //Else try to set from local storage
        else {
          state.gameInfo.authKey = loadGameAuthKey(state.gameInfo.gameID);
        }
      }
      state.gameDynamicInfo.lastUpdate = 0;
      state.playerOne = {};
      state.playerTwo = {};
      state.activeLayers = undefined;
      state.activeChainLink = undefined;

      return state;
    },
    setOpponentTyping: (state, action: PayloadAction<boolean>) => {
      state.opponentIsTyping = action.payload;
    },
    setOpponentPresence: (
      state,
      action: PayloadAction<GameState['opponentPresence']>
    ) => {
      state.opponentPresence = action.payload ?? null;
    },
    // Receive game state directly from SSE (no HTTP round-trip needed)
    receiveGameState: (state, action: PayloadAction<GameState>) => {
      if (action.payload === undefined) {
        return state;
      }
      const prevGame = (original(state) ?? current(state)) as GameState;
      mergeReceivedGameState(state, prevGame, action.payload);
      return state;
    }
  },
  // The `extraReducers` field lets the slice handle actions defined elsewhere,
  // including actions generated by createAsyncThunk or in other slices.
  extraReducers: (builder) => {
    // playCard
    builder.addCase(playCard.pending, (state, action) => {
      // player input in progress
      state.isPlayerInputInProgress = true;
      state.playerInputRequestId = action.meta.requestId;
      const playedCard = action.meta.arg?.cardParams;
      if (state.turnPhase?.turnPhase === 'P')
        state.sentPitch = playedCard?.cardNumber;
      if (!state.inFlightPlay) {
        state.inFlightPlay = {
          requestId: action.meta.requestId,
          ...(playedCard && hasUniqueId(playedCard)
            ? { uniqueId: playedCard.uniqueId }
            : {})
        };
      }
      return state;
    });
    builder.addCase(playCard.fulfilled, (state, action) => {
      // The next SSE game-state update clears isPlayerInputInProgress.
      state.isPlayerInputInProgress = false;
      if (state.inFlightPlay?.requestId === action.meta.requestId) {
        state.pendingHandRemoval = undefined;
        state.isAwaitingPlayState = true;
        state.awaitingPlayRequestId = action.meta.requestId;
        state.inFlightPlay = undefined;
      }
      return state;
    });
    builder.addCase(playCard.rejected, (state, action) => {
      state.isPlayerInputInProgress = false;
      if (state.inFlightPlay?.requestId !== action.meta.requestId) {
        return state;
      }
      restoreHandCards(state, [
        ...(state.pendingHandRemoval ? [state.pendingHandRemoval] : []),
        ...restorableQueuedHandPlays(state)
      ]);
      state.pendingHandRemoval = undefined;
      state.sentPitch = undefined;
      state.inFlightPlay = undefined;
      state.queuedHandPlays = [];
      return state;
    });

    // submitButton
    builder.addCase(submitButton.pending, (state, action) => {
      // player input in progress
      state.isPlayerInputInProgress = true;
      state.playerInputRequestId = action.meta.requestId;
      state.buttonInput = 'inflight';
      returnQueuedHandPlays(state);
      return state;
    });
    builder.addCase(submitButton.fulfilled, (state) => {
      state.isPlayerInputInProgress = false;
      state.buttonInput = 'awaiting';
      return state;
    });
    builder.addCase(submitButton.rejected, (state) => {
      state.isPlayerInputInProgress = false;
      state.buttonInput = undefined;
      return state;
    });

    builder.addCase(submitMultiButton.pending, (state, action) => {
      // player input in progress
      state.isPlayerInputInProgress = true;
      state.playerInputRequestId = action.meta.requestId;
      state.buttonInput = 'inflight';
      returnQueuedHandPlays(state);
      return state;
    });
    builder.addCase(submitMultiButton.fulfilled, (state) => {
      state.isPlayerInputInProgress = false;
      state.buttonInput = 'awaiting';
      return state;
    });
    builder.addCase(submitMultiButton.rejected, (state) => {
      state.isPlayerInputInProgress = false;
      state.buttonInput = undefined;
      return state;
    });

    // gameLobby
    builder.addCase(gameLobby.fulfilled, (state, action) => {
      state.isUpdateInProgress = false;
      state.isPlayerInputInProgress = false;

      if (action.payload === undefined) {
        return state;
      }
      if (action.meta.arg.game.gameID !== state.gameInfo.gameID) {
        return state;
      }

      if (action.payload.lastUpdate !== undefined) {
        state.gameDynamicInfo.lastUpdate = action.payload.lastUpdate;
      }

      if (action.payload.theirHero === undefined) {
        if (state.gameLobby === undefined) {
          state.gameLobby = action.payload;
        } else {
          Object.assign(state.gameLobby, action.payload);
        }
      } else {
        state.gameInfo.isPrivateLobby =
          action.payload.isPrivateLobby ?? state.gameInfo.isPrivateLobby;
        state.chatLog = action.payload.gameLog?.split('<br>');
        state.playerTwo.Name = action.payload.theirName;

        // gameInfo
        state.gameLobby = action.payload;

        state.chatEnabled = action.payload.chatEnabled ?? false;
        state.opponentIsTyping = action.payload.opponentIsTyping ?? false;
        state.opponentPresence = null;
      }

      // set isFullRematch to false
      state.isFullRematch = false;
      state.hasGameEnded = false;

      return state;
    });
    builder.addCase(gameLobby.pending, (state) => {
      state.isUpdateInProgress = true;
      return state;
    });
    builder.addCase(gameLobby.rejected, (state) => {
      state.isUpdateInProgress = false;
      return state;
    });
  }
});

// export const {} = gameSlice.actions;

export default gameSlice.reducer;

const { actions } = gameSlice;
export const {
  setPopUp,
  setGameStart,
  setRecoveredAuthKey,
  clearPopUp,
  setCardListFocus,
  setCardListLoadFocus,
  clearCardListFocus,
  toggleCardListSort,
  removeCardFromHand,
  removeHandCard,
  queueHandPlay,
  sendQueuedHandPlay,
  dropQueuedHandPlay,
  expireInFlightPlay,
  expireAwaitingPlayState,
  openOptionsMenu,
  closeOptionsMenu,
  openInventory,
  closeInventory,
  showChainLinkSummary,
  hideChainLinkSummary,
  hideActiveLayer,
  showActiveLayer,
  setIsUpdateInProgressFalse,
  clearGetLobbyRefresh,
  clearGameInfo,
  toggleShowModals,
  toggleChatModal,
  enableModals,
  disableModals,
  setHeroInfo,
  markHeroIntroAsShown,
  restoreGameInfo,
  setLobbyAltArts,
  setDeckCosmetics,
  setShuffling,
  setAddBotDeck,
  setClashReveal,
  setDeckPeek,
  setHeroTransform,
  setArsenalFlip,
  setArsenalDestroy,
  landArsenalFromDeck,
  landCardPitch,
  landDeckPut,
  landHandDraw,
  landHeroFlip,
  landRiptideSpikes,
  landScabskinRoll,
  landSharpen,
  setEquipDestroy,
  clearEquipDestroy,
  setReplayStart,
  setOpponentTyping,
  setOpponentPresence,
  addDamagePopup,
  removeDamagePopup,
  addHealingPopup,
  removeHealingPopup,
  addActionPointPopup,
  removeActionPointPopup,
  setSpectatorCameraView,
  setReplayHideOpponentHand,
  receiveGameState
} = actions;

export const isHandPlayBusy = (game: GameState): boolean =>
  game.inFlightPlay !== undefined ||
  !!game.isAwaitingPlayState ||
  (game.queuedHandPlays?.length ?? 0) > 0;

const PITCH_BY_COLOUR: Record<string, number> = { red: 1, yellow: 2, blue: 3 };

const stillOwesPitch = (game: GameState): boolean => {
  let owed =
    (game.playerOne.PitchCost ?? 0) -
    (Number(game.playerOne.PitchRemaining) || 0);
  const pending = [
    ...(game.sentPitch ? [game.sentPitch] : []),
    ...(game.queuedHandPlays ?? []).map((entry) => entry.card.cardNumber)
  ];
  for (const cardNumber of pending) {
    const value = PITCH_BY_COLOUR[cardNumber.split('_').pop() ?? ''];
    if (!value) return false;
    owed -= value;
  }
  return owed > 0;
};

export const canQueueHandPlay = (game: GameState, card: Card): boolean =>
  (game.inFlightPlay !== undefined ||
    !!game.isAwaitingPlayState ||
    (game.queuedHandPlays?.length ?? 0) > 0) &&
  !game.buttonInput &&
  (game.turnPhase?.turnPhase === 'B' ||
    (game.turnPhase?.turnPhase === 'P' && stillOwesPitch(game))) &&
  hasUniqueId(card) &&
  !!card.action;

export const flushHandPlayQueue = (): AppThunk => (dispatch, getState) => {
  const gate = getState().game;
  if (gate.inFlightPlay || gate.isAwaitingPlayState || gate.buttonInput) {
    return;
  }
  for (;;) {
    const game = getState().game;
    const entry = game.queuedHandPlays?.[0];
    if (!entry) return;
    if (
      !entry.missing &&
      (entry.pitchCost === undefined
        ? game.turnPhase?.turnPhase === 'B'
        : game.turnPhase?.turnPhase === 'P' &&
          game.playerOne.PitchCost === entry.pitchCost) &&
      entry.card.action &&
      entry.card.action === entry.mode
    ) {
      dispatch(sendQueuedHandPlay());
      dispatch(playCard({ cardParams: entry.card }));
      return;
    }
    dispatch(dropQueuedHandPlay());
  }
};

export const getGameInfo = (state: RootState) => state.game.gameInfo;

const selectPlayerOnePermanents = (state: RootState) =>
  state.game.playerOne.Permanents;
const selectPlayerTwoPermanents = (state: RootState) =>
  state.game.playerTwo.Permanents;

const gemStackIDsFor = (card: Card): string[] | undefined =>
  card.gem && card.gem !== 'none' && card.actionDataOverride !== undefined
    ? [card.actionDataOverride]
    : undefined;

const linkKeysFor = (card: Card): string[] | undefined => {
  const linkKey = linkKeyOf(card);
  return linkKey ? [linkKey] : undefined;
};

const buildPermanentsAsStack = (
  permanents: Card[] | undefined
): CardStack[] => {
  const cards = permanents || [];
  if (cards.length === 0) return [];

  const result: CardStack[] = [];
  const byCardNumber = new Map<string, number[]>();
  let idIndex = 0;

  const sorted = cards.slice();
  sorted.sort((a, b) => a.cardNumber.localeCompare(b.cardNumber));

  for (const currentCard of sorted) {
    if (currentCard.cardNumber === 'EVR070') {
      result.push({
        card: currentCard,
        count: 1,
        id: `${currentCard.cardNumber}-${idIndex++}`,
        gemStackIDs: gemStackIDsFor(currentCard),
        linkKeys: linkKeysFor(currentCard)
      });
      continue;
    }

    const candidates = byCardNumber.get(currentCard.cardNumber);
    let matched = false;

    if (candidates) {
      for (const idx of candidates) {
        if (stacksTogether(result[idx].card, currentCard)) {
          result[idx].count++;
          const stackIDs = result[idx].gemStackIDs;
          if (stackIDs && currentCard.actionDataOverride !== undefined) {
            stackIDs.push(currentCard.actionDataOverride);
          }
          const linkKey = linkKeyOf(currentCard);
          if (linkKey) (result[idx].linkKeys ??= []).push(linkKey);
          matched = true;
          break;
        }
      }
    }

    if (!matched) {
      const idx = result.length;
      if (candidates) {
        candidates.push(idx);
      } else {
        byCardNumber.set(currentCard.cardNumber, [idx]);
      }
      result.push({
        card: currentCard,
        count: 1,
        id: `${currentCard.cardNumber}-${idIndex++}`,
        gemStackIDs: gemStackIDsFor(currentCard),
        linkKeys: linkKeysFor(currentCard)
      });
    }
  }

  return result;
};

const selectPlayerOnePermanentsAsStack = createSelector(
  [selectPlayerOnePermanents],
  (permanents) => buildPermanentsAsStack(permanents)
);

const selectPlayerTwoPermanentsAsStack = createSelector(
  [selectPlayerTwoPermanents],
  (permanents) => buildPermanentsAsStack(permanents)
);

export const selectPermanentsAsStack = (
  state: RootState,
  isPlayer: boolean
): CardStack[] => {
  return isPlayer
    ? selectPlayerOnePermanentsAsStack(state)
    : selectPlayerTwoPermanentsAsStack(state);
};
