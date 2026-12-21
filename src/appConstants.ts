// For dev env use local proxy, on production connect directly to server.
export const GAME_LIMIT_LIVE = 1000000;
export const GAME_LIMIT_BETA = 1000;

export const CLOUD_IMAGES_URL = 'https://images.talishar.net/public';

export const BACKEND_URL = import.meta.env.DEV
  ? '/api/'
  : `https://${import.meta.env.VITE_BACKEND_URL}/${
      import.meta.env.VITE_BACKEND_DIRECTORY
    }/`;

export const DATADOLL_URL = import.meta.env.DEV
  ? '/datadoll/'
  : `https://${import.meta.env.VITE_DATADOLL_URL}/`;

export const FAB_BAZAAR_DECKS_API_URL =
  'https://fabbazaar.app/api/talishar/decks';
export const FAB_BAZAAR_DECK_URL_BASE = 'https://fabbazaar.app/decks/';
export const FABRARY_DECK_URL_BASE = 'https://fabrary.net/decks/';

// what playmat is the default
export const DEFAULT_PLAYMAT = `Default`;

// in pixels
export const BREAKPOINT_SMALL = 576;
export const BREAKPOINT_MEDIUM = 768;
export const BREAKPOINT_LARGE = 992;
export const BREAKPOINT_EXTRA_LARGE = 1200;

// How long in ms for a click versus 'long press'
// TODO: make this user definable
export const LONG_PRESS_TIMER = 200;

// BE query enums:
export const PLAYER_OPTIONS = 'mySettings';
export const END_GAME_STATS = 'myStatsPopup';

// Process Input Enums
export const PROCESS_INPUT = {
  PLAY_EQUIPMENT_ABILITY: 3,
  ADD_TO_ARSENAL: 4,
  PLAY_FROM_ARSENAL: 5,
  PITCH_DECK: 6,
  NUMBER_INPUT: 7,
  OPT_CHOOSE_TOP_OR_BOTTOM: 9,
  ITEM_ABILITY: 10,
  PLAY_FROM_BANISH: 14,
  PLAY_FROM_THEIR_BANISH: 15,
  BUTTON_INPUT: 17,
  MULTI_CHOOSE: 19,
  YES_NO: 20,
  COMBAT_CHAIN_ABILITY: 21,
  AURA_ABILITY: 22,
  CHOOSE_CARD: 23,
  ALLY_ABILITY: 24,
  LANDMARK_ABILITY: 25,
  CHANGE_SETTING: 26,
  PLAY_FROM_HAND: 27,
  CHOOSE_TOP_OPPONENT: 29,
  NAME_CARD: 30,
  REORDER_LAYERS: 33,
  PLAY_FROM_DECK: 35,
  PASS: 99,
  BREAK_COMBAT_CHAIN: 100,
  PASS_BLOCK_AND_REACTIONS: 101,
  TOGGLE_EQUIPMENT_ACTIVE: 102,
  TOGGLE_PERMANENT_ACTIVE: 103,
  TOGGLE_OPPONENT_PERMANENT_ACTIVE: 104,
  SKIP_ALL_RUNECHANTS: 105,

  UNDO: 10000,
  CANCEL_BLOCKS: 10001,
  REVERT_TO_PRIOR_TURN: 10003,

  // Manual Mode
  ADD_ACTION_POINT: 10002,
  SUBTRACT_ACTION_POINT: 10004,
  ADD_1_HP_SELF: 10006,
  SUBTRACT_1_HP_SELF: 10005,
  ADD_1_HP_OPPONENT: 10008,
  SUBTRACT_1_HP_OPPONENT: 10007,
  DRAW_CARD_SELF: 10009,
  DRAW_CARD_OPPONENT: 10010,
  ADD_CARD_TO_HAND_SELF: 10011,
  ADD_RESOURCE_TO_POOL_SELF: 10012,
  ADD_RESOURCE_TO_POOL_OPPONENT: 10013,
  REMOVE_RESOURCE_FROM_POOL_OPPONENT: 10014,
  REMOVE_RESOURCE_FROM_POOL_SELF: 10015,
  REMOVE_ARSENAL_FROM_SELF: 10016,
  REMOVE_ARSENAL_FROM_OPPONENT: 10017,
  HOP_TO_TURN: 10018,
  REPLAY_STEP_BACK: 10023,
  TOGGLE_AI_INFINITE_HP: 10019,
  SET_PRACTICE_DUMMY_WEAPON_POWER: 10020,

  // End game options
  QUICK_REMATCH: 100000,
  MAIN_MENU: 100001,
  CONCEDE_GAME: 100002,
  REPORT_BUG: 100003,
  FULL_REMATCH: 100004,
  SWAP_HEROES_REMATCH: 100021,
  CURRENT_PLAYER_INACTIVE: 100005,
  CURRENT_PLAYER_ACTIVE: 100006,
  CLAIM_VICTORY_OVER_INACTIVE_OPPONENT: 100007,
  RATING_THUMBS_UP: 100008,
  RATING_THUMBS_DOWN: 100009,
  GRANT_BADGE: 100010,
  CREATE_REPLAY: 100012,
  ALLOW_SPECTATORS: 100013,
  REPORT_PLAYER: 100014,
  ENABLE_CHAT: 100015,
  CONFIRM_UNDO: 100016,
  DECLINE_UNDO: 100017,
  CONFIRM_THIS_TURN_UNDO: 100018,
  CONFIRM_LAST_TURN_UNDO: 100019,
  DECLINE_CHAT: 100020,
  CONFIRM_CHAIN_LINK_UNDO: 100022,
  SAVE_SNAPSHOT: 100023,
  DISABLE_CHAT: 100026,
  OFFER_DRAW: 100027,
  ACCEPT_DRAW: 100028,
  DECLINE_DRAW: 100029,
  CLAIM_DRAW_OVER_INACTIVE_OPPONENT: 100030,
  ACCEPT_TAKEBACK: 100031,
  DECLINE_TAKEBACK: 100032,
  SEND_HELD_RESULT: 100033
};

// Default shortcut inputs
export const DEFAULT_SHORTCUTS = {
  TOGGLE_OPTIONS_MENU: 'KeyM',
  PASS_TURN: 'Space',
  PASS_MIDDLE_CLICK: 'MiddleClick',
  REPLAY_PREVIOUS_STEP: 'ArrowLeft',
  REPLAY_NEXT_STEP: 'ArrowRight',
  CLOSE_WINDOW: 'Escape',
  UNDO: 'KeyU',
  UNDOALT: 'KeyZ',
  TOGGLE_MANUAL_MODE: 'KeyN'
};

export const GAME_FORMAT = {
  CLASSIC_CONSTRUCTED: 'cc',
  COMPETITIVE_CC: 'compcc',
  BLITZ: 'blitz',
  COMPETITIVE_BLITZ: 'compblitz',
  OPEN_CC: 'futurecc',
  COMMONER: 'commoner',
  CLASH: 'clash',
  SEALED: 'sealed',
  DRAFT: 'draft',
  LLCC: 'llcc',
  //LLBLITZ: 'llblitz',
  OPEN_BLITZ: 'openformatblitz',
  OPEN_LL_CC: 'futurell',
  BRAWL: 'brawl',
  PRECON: 'precon',
  COMPETITIVE_LL: 'compllcc',
  SAGE: 'sage',
  COMPETITIVE_SAGE: 'compsage',
  OPEN_SAGE: 'futuresage',
  OPEN: 'open',
  GAGE: 'gage',
  KANKAN: 'kankan'
  //OPEN_LL_BLITZ: 'openformatllblitz'
};

export const GAME_FORMAT_NUMBER = {
  CLASSIC_CONSTRUCTED: '0',
  COMPETITIVE_CC: '1',
  BLITZ: '2',
  COMPETITIVE_BLITZ: '3',
  OPEN_CC: '4',
  COMMONER: '5',
  CLASH: '-1',
  SEALED: '6',
  DRAFT: '7',
  LLCC: '8',
  //LLBLITZ: '9',
  OPEN_BLITZ: '10',
  OPEN_LL_CC: '11',
  //OPEN_LL_BLITZ: '12'
  PRECON: '-2',
  COMPETITIVE_LL: '13',
  SAGE: '14',
  COMPETITIVE_SAGE: '15',
  OPEN_SAGE: '16',
  OPEN: '17',
  GAGE: '18',
  KANKAN: '19'
};

// Create a mapping from number format to string format for normalization
const FORMAT_NUMBER_TO_STRING: { [key: string]: string } = Object.entries(
  GAME_FORMAT_NUMBER
).reduce((acc, [key, value]) => {
  const stringKey = key as keyof typeof GAME_FORMAT;
  if (stringKey in GAME_FORMAT) {
    acc[value] = GAME_FORMAT[stringKey];
  }
  return acc;
}, {} as { [key: string]: string });

/**
 * Normalizes format values to their string representation (GAME_FORMAT values)
 * Handles both string formats ('precon') and number formats ('-2')
 */
export const normalizeFormat = (
  format: string | number | null | undefined
): string | null => {
  if (!format) return null;
  const formatStr = String(format);
  // If it's a number format, convert to string format
  return FORMAT_NUMBER_TO_STRING[formatStr] || formatStr;
};

/**
 * Checks if a format is preconstructed, handling both string and number formats
 */
export const isPreconFormat = (
  format: string | number | null | undefined
): boolean => {
  const normalized = normalizeFormat(format);
  return normalized === GAME_FORMAT.PRECON;
};

export const AI_DECK = {
  DUMMY: 'Dummy',
  IRACC: 'IraCC',
  FAICC: 'FaiCC',
  HALACC: 'HalaCC',
  JARLCC: 'JarlCC',
  LEVIACC: 'LeviaCC',
  STARVOCC: 'StarvoCC',
  BOLTYNCC: 'BoltynCC',
  AURORACC: 'AuroraCC',
  FANGCC: 'FangCC',
  BRIARSAGE: 'BriarSAGE',
  BRAVOSAGE: 'BravoSAGE',
  IRASAGE: 'IraSAGE',
  KAYOSAGE: 'KayoSAGE',
  DORINTHEASAGE: 'DorintheaSAGE',
  HALASAGE: 'HalaSAGE',
  FAISAGE: 'FaiSAGE'
};

export interface AiDeckOption {
  value: string;
  labelKey: string;
  hero: string;
}

const AI_DECK_DUMMY: AiDeckOption = {
  value: AI_DECK.DUMMY,
  labelKey: 'MENU.CREATE_GAME.PRACTICE_DUMMY',
  hero: 'DUMMY'
};

const AI_DECKS_SMALL: AiDeckOption[] = [
  {
    value: AI_DECK.BRIARSAGE,
    labelKey: 'MENU.CREATE_GAME.BRIAR_SAGE',
    hero: 'ELE063'
  },
  {
    value: AI_DECK.BRAVOSAGE,
    labelKey: 'MENU.CREATE_GAME.BRAVO_SAGE',
    hero: 'BDD001'
  },
  {
    value: AI_DECK.IRASAGE,
    labelKey: 'MENU.CREATE_GAME.IRA_SAGE',
    hero: 'CRU046'
  },
  {
    value: AI_DECK.KAYOSAGE,
    labelKey: 'MENU.CREATE_GAME.KAYO_SAGE',
    hero: 'kayo'
  },
  {
    value: AI_DECK.DORINTHEASAGE,
    labelKey: 'MENU.CREATE_GAME.DORINTHEA_SAGE',
    hero: 'dorinthea'
  },
  {
    value: AI_DECK.HALASAGE,
    labelKey: 'MENU.CREATE_GAME.HALA_SAGE',
    hero: 'hala'
  },
  {
    value: AI_DECK.FAISAGE,
    labelKey: 'MENU.CREATE_GAME.FAI_SAGE',
    hero: 'fai'
  }
];

const AI_DECKS_LARGE: AiDeckOption[] = [
  { value: AI_DECK.IRACC, labelKey: 'MENU.CREATE_GAME.IRA_CC', hero: 'HER123' },
  { value: AI_DECK.FAICC, labelKey: 'MENU.CREATE_GAME.FAI_CC', hero: 'UPR044' },
  { value: AI_DECK.HALACC, labelKey: 'MENU.CREATE_GAME.HALA_CC', hero: 'hala_bladesaint_of_the_vow' },
  { value: AI_DECK.JARLCC, labelKey: 'MENU.CREATE_GAME.JARL_CC', hero: 'jarl_vetreidi' },
  { value: AI_DECK.LEVIACC, labelKey: 'MENU.CREATE_GAME.LEVIA_CC', hero: 'levia_shadowborn_abomination' },
  { value: AI_DECK.STARVOCC, labelKey: 'MENU.CREATE_GAME.STARVO_CC', hero: 'bravo_star_of_the_show' },
  { value: AI_DECK.BOLTYNCC, labelKey: 'MENU.CREATE_GAME.BOLTYN_CC', hero: 'ser_boltyn_breaker_of_dawn' },
  { value: AI_DECK.AURORACC, labelKey: 'MENU.CREATE_GAME.AURORA_CC', hero: 'aurora_legacy_of_tempest' },
  { value: AI_DECK.FANGCC, labelKey: 'MENU.CREATE_GAME.FANG_CC', hero: 'fang_dracai_of_blades' }
];

// Formats using young heroes or smaller decks use the 40-card SAGE bots;
// Classic Constructed formats use the 60-card bots.
export const isSmallDeckFormat = (
  format: string | number | undefined
): boolean => {
  const normalized = normalizeFormat(format)?.toLowerCase() ?? '';
  return (
    normalized.includes('sage') ||
    normalized.includes('blitz') ||
    [
      GAME_FORMAT.COMMONER,
      GAME_FORMAT.CLASH,
      GAME_FORMAT.DRAFT,
      GAME_FORMAT.SEALED
    ].includes(normalized)
  );
};

export const isOpenFormat = (
  format: string | number | null | undefined
): boolean => normalizeFormat(format) === GAME_FORMAT.OPEN;

// The practice dummy has no deck size requirements, so it is offered
// everywhere. Open format is unrestricted, so it offers every bot deck.
export const AI_DECKS_FOR_FORMAT = (
  format: string | number | undefined
): AiDeckOption[] => [
  AI_DECK_DUMMY,
  ...(isOpenFormat(format)
    ? [...AI_DECKS_LARGE, ...AI_DECKS_SMALL]
    : isSmallDeckFormat(format)
    ? AI_DECKS_SMALL
    : AI_DECKS_LARGE)
];

// Preconstructed deck data
const PRECON_DECK_DATA = [
  {
    name: 'Maxx, the Hype Nitro',
    link: 'https://fabrary.net/decks/01JRH0631MH5A9JPVGTP3TKJXN',
    hero: 'EVO004'
  },
  {
    name: 'Aurora, Shooting Star',
    link: 'https://fabrary.net/decks/01JN2DEG4X2V8DVMCWFBWQTTSC',
    hero: 'ROS007'
  },
  {
    name: 'Jarl Vetreiđi',
    link: 'https://fabrary.net/decks/01JCPPENK52DTRBJZMWQF8S0X2',
    hero: 'AJV001'
  },
  {
    name: 'Dash I/O',
    link: 'https://fabrary.net/decks/01J9822H5PANJAFQVMC4TPK4Z1',
    hero: 'EVO001'
  },
  {
    name: 'Azalea, Ace in the Hole',
    link: 'https://fabrary.net/decks/01J3GKKSTM773CW7BG3RRJ5FJH',
    hero: 'ARC038'
  },
  {
    name: 'Ser Boltyn, Breaker of Dawn',
    link: 'https://fabrary.net/decks/01J202NH0RG8S0V8WXH1FWB2AH',
    hero: 'MON029'
  },
  {
    name: 'Kayo, Armed and Dangerous',
    link: 'https://fabrary.net/decks/01HWNCK2BYPVKK6701052YYXMZ',
    hero: 'HVY001'
  },
  {
    name: 'Gravy Bones, Shipwrecked Looter',
    link: 'https://fabrary.net/decks/01JVYZ0NCHP49HAP40C23P14E3',
    hero: 'SEA043'
  },
  {
    name: 'Ira, Scarlet Revenger',
    link: 'https://fabrary.net/decks/01JZ97KZ5TQV8E0FYMAM0XVNX7',
    hero: 'HER123'
  },
  {
    name: 'Pleiades, Superstar',
    link: 'https://fabrary.net/decks/01K4XX1ERKXRYW8XHWE9BTAS4W',
    hero: 'SUP009'
  },
  {
    name: 'Rhinar, Reckless Rampage',
    link: 'https://fabrary.net/decks/01K74RSFG9RTVPVN534DZPJJNQ',
    hero: 'WTR001'
  },
  {
    name: 'Arakni, 5L!p3d 7hRu 7h3 cR4X',
    link: 'https://fabrary.net/decks/01K74RXDPRPJT9YWGFVAPHECDF',
    hero: 'HNT261'
  },
  {
    name: 'Hala, Bladesaint of the Vow',
    link: 'https://fabrary.net/decks/01KNHHE1MY39BC4PXYXMTJVT1M',
    hero: 'AHA001'
  },
  {
    name: 'Zyggy Starlight',
    link: 'https://fabrary.net/decks/01KREWW7RJS0GZ2PCCD4BM47QY',
    hero: 'OMN001'
  },
  {
    name: 'Olympia, Prized Fighter',
    link: 'https://fabrary.net/decks/01KP7ZJNFZZD8YNGP438FT8SFG',
    hero: 'HVY092'
  },
  {
    name: 'Malice, Domina of the Dead',
    link: 'https://fabrary.net/decks/01KXQF1YZHCHP2KAMDBS5WC5Q9',
    hero: 'IAR053'
  },
  {
    name: 'Dr. Mortimer, Blight of the Pits',
    link: 'https://fabrary.net/decks/01M01B0MCJRZHMDRFZNBCT1B1J',
    hero: 'MPA002'
  }
];

// Create sorted arrays for easier consumption
const SORTED_PRECON_DECKS = PRECON_DECK_DATA.map((deck) => ({ ...deck })).sort(
  (a, b) => a.name.localeCompare(b.name)
);

export const PRECON_DECKS = {
  DATA: SORTED_PRECON_DECKS,
  LINKS: SORTED_PRECON_DECKS.map((deck) => deck.link),
  NAMES: SORTED_PRECON_DECKS.map((deck) => deck.name),
  HEROES: SORTED_PRECON_DECKS.map((deck) => deck.hero)
};

// KanKan: both players play this one deck, and share it during the game.
// The backend loads it whatever deck is sent (KANKAN_DECK_LINK in FormatCodes.php).
const KANKAN_DECK_DATA = [
  {
    name: 'KanKan',
    link: 'https://fabrary.net/decks/01MA51Y5EE4J5850JC1PB2JX8C',
    hero: 'ARC114'
  }
];

export const KANKAN_DECKS = {
  DATA: KANKAN_DECK_DATA,
  LINKS: KANKAN_DECK_DATA.map((deck) => deck.link),
  NAMES: KANKAN_DECK_DATA.map((deck) => deck.name),
  HEROES: KANKAN_DECK_DATA.map((deck) => deck.hero)
};

/**
 * Formats where players pick from a fixed list of decks instead of bringing their own
 */
export const isFixedDeckFormat = (
  format: string | number | null | undefined
): boolean => {
  const normalized = normalizeFormat(format);
  return normalized === GAME_FORMAT.PRECON || normalized === GAME_FORMAT.KANKAN;
};

/**
 * The decks a fixed deck format offers (precon decks by default)
 */
export const getFixedDecks = (
  format: string | number | null | undefined
): typeof PRECON_DECKS =>
  normalizeFormat(format) === GAME_FORMAT.KANKAN ? KANKAN_DECKS : PRECON_DECKS;

export const URL_END_POINT = {
  GET_GAME_LIST: 'APIs/GetGameListV2.php',
  GET_GAME_INFO: 'APIs/GetGameInfo.php',
  CREATE_GAME: 'APIs/CreateGame.php',
  REPLAYS: 'APIs/CreateReplayGame.php',
  GET_SAVED_REPLAYS: 'APIs/GetSavedReplays.php',
  GET_RECENT_GAMES: 'APIs/GetRecentGames.php',
  SAVE_RECENT_GAME: 'APIs/SaveRecentGame.php',
  GET_MATCH_HISTORY: 'APIs/GetMatchHistory.php',
  GET_REPLAY_TURNS: 'APIs/GetReplayTurns.php',
  SET_REPLAY_FAVORITE: 'APIs/SetReplayFavorite.php',
  SET_REPLAY_NOTE: 'APIs/SetReplayNote.php',
  DELETE_REPLAY: 'APIs/DeleteReplay.php',
  GET_POPUP: 'GetPopupAPI.php',
  PROCESS_INPUT: 'ProcessInput.php?',
  PROCESS_INPUT_POST: 'ProcessInputAPI.php',
  CHOOSE_FIRST_PLAYER: 'APIs/ChooseFirstPlayer.php',
  GET_FAVORITE_DECKS: 'APIs/GetFavoriteDecks.php',
  GET_LOBBY_INFO: 'APIs/GetLobbyInfo.php',
  GET_LOBBY_REFRESH: 'APIs/GetLobbyRefresh.php',
  JOIN_GAME: 'APIs/JoinGame.php',
  SUBMIT_SIDEBOARD: 'APIs/SubmitSideboard.php',
  USER_PROFILE: 'APIs/UserProfileAPI.php',
  CHANGE_DISPLAY_NAME: 'APIs/ChangeDisplayNameAPI.php',
  CLEAR_RUST_COUNTERS: 'APIs/ClearRustCounters.php',
  LOGIN: 'AccountFiles/PasswordLoginAPI.php',
  LOGIN_WITH_COOKIE: 'AccountFiles/TryLoginAPI.php',
  LOGOUT: `AccountFiles/LogoutUserAPI.php`,
  SIGNUP: `AccountFiles/SignupAPI.php`,
  FORGOT_PASSWORD: `AccountFiles/PasswordResetRequestAPI.php`,
  RESET_PASSWORD: `AccountFiles/ResetPassword.php`,
  DELETE_ACCOUNT: `AccountFiles/DeleteAccountAPI.php`,
  GET_COSMETICS: `APIs/GetCosmetics.php`,
  DELETE_DECK: `APIs/DeleteDeckAPI.php`,
  ADD_FAVORITE_DECK: `APIs/AddFavoriteDeck.php`,
  UPDATE_FAVORITE_DECK: `APIs/UpdateFavoriteDeck.php`,
  GET_DECK_CARDS: `APIs/GetDeckCards.php`,
  SAVE_DECK_COSMETICS: `APIs/SaveDeckCosmetics.php`,
  PATREON_LOGIN: `AccountFiles/PatreonLoginAPI.php`,
  METAFY_LOGIN: `AccountFiles/MetafyLoginAPI.php`,
  METAFY_SIGNUP: `AccountFiles/MetafySignupAPI.php`,
  GOOGLE_SIGNUP: `AccountFiles/GoogleSignupAPI.php`,
  METAFY_REFRESH_COMMUNITIES: `APIs/RefreshMetafyCommunities.php`,
  LOAD_BUG_REPORT: `LoadBugReport.php`,
  SUBMIT_LOBBY_INPUT: 'APIs/SubmitLobbyInput.php',
  KICK_PLAYER: 'APIs/KickPlayer.php',
  GET_MOD_PAGE_DATA: 'APIs/GetModPageData.php',
  SITE_METRICS: 'APIs/SiteMetrics.php',
  SETTINGS_METRICS: 'APIs/SettingsMetrics.php',
  PAGE_METRICS: 'APIs/PageMetrics.php',
  GET_MONETIZATION_REPORT: 'APIs/GetMonetizationReport.php',
  GET_GAME_HEALTH_REPORT: 'APIs/GetGameHealthReport.php',
  GET_SETTINGS_ADOPTION_REPORT: 'APIs/GetSettingsAdoptionReport.php',
  GET_PAGE_VISITS_REPORT: 'APIs/GetPageVisitsReport.php',
  HERO_ART_METRICS: 'APIs/HeroArtMetrics.php',
  GET_HERO_ART_REPORT: 'APIs/GetHeroArtReport.php',
  RESET_ALL_RUST_COUNTERS: 'APIs/ResetAllRustCounters.php',
  SEARCH_USERNAMES: 'APIs/SearchUsernames.php',
  BAN_PLAYER: 'BanPlayer.php',
  CLOSE_GAME: 'CloseGame.php',
  FRIEND_LIST: 'APIs/FriendListAPI.php',
  GAME_INVITE: 'APIs/GameInviteAPI.php',
  BLOCKED_USERS: 'APIs/BlockedUsersAPI.php',
  USERNAME_MODERATION: 'APIs/UsernameModeration.php',
  BLOCK_REPORTS: 'APIs/BlockReports.php',
  SUBMIT_PLAYER_REPORT: 'APIs/SubmitPlayerReport.php',
  GET_PLAYER_REPORTS: 'APIs/GetPlayerReports.php',
  DELETE_PLAYER_REPORT: 'APIs/DeletePlayerReport.php',
  DISMISS_BAN_EVADER: 'APIs/DismissBanEvader.php',
  GET_TOP_SPECTATORS: 'APIs/GetTopSpectators.php',
  DISMISS_SPECTATOR: 'APIs/DismissSpectator.php',
  SYSTEM_MESSAGE: 'APIs/SystemMessageAPI.php',
  GET_SYSTEM_MESSAGE: 'APIs/GetSystemMessage.php',
  GET_LAST_ACTIVE_GAME: 'APIs/GetLastActiveGame.php',
  SHARE_REPLAY: 'APIs/ShareReplay.php',
  DOWNLOAD_REPLAY: 'APIs/DownloadReplay.php',
  CREATE_SHARED_REPLAY_GAME: 'APIs/CreateSharedReplayGame.php',
  CREATE_SNAPSHOT_GAME: 'APIs/CreateSnapshotGame.php',
  JOIN_SNAPSHOT_GAME: 'APIs/JoinSnapshotGame.php',
  SYNC_METAFY_SUBSCRIBERS: 'APIs/SyncMetafySubscribers.php',
  GET_APP_INFO: 'AccountFiles/GetAppInfoAPI.php',
  GET_HERO_MASTERY: 'APIs/GetHeroMastery.php',
  GET_LEGAL_HEROES: 'APIs/GetLegalHeroes.php',
  GET_FIND_MATCH_STATUS: 'APIs/GetFindMatchStatus.php',
  FIND_MATCH: 'APIs/FindMatch.php',
  SAVE_HERO_MASTERY_FRAME: 'APIs/SaveHeroMasteryFrame.php',
  GENERATE_AUTH_TOKEN: 'AccountFiles/GenerateAuthTokenAPI.php'
};

export const GAME_VISIBILITY = {
  PUBLIC: 'public',
  PRIVATE: 'private',
  FRIENDS_ONLY: 'friends-only'
};

export const ADD_DECK_TO_FAVORITES = {
  TRUE: 1,
  FALSE: 0
};

export const ZONE = {
  HAND: 'HAND',
  HERO: 'HERO',
  ALLIES: 'ALLIES',
  EQUIPMENT: 'EQUIPMENT',
  ITEMS: 'ITEMS',
  ARSENAL: 'ARSENAL',
  AURAS: 'AURAS',
  PERMANENTS: 'PERMANENTS',
  LANDMARKS: 'LANDMARKS'
};

export const QUERY_STATUS = {
  SUCCESS: 'success',
  FAILED: 'failed',
  LOADING: 'loading',
  IDLE: 'idle'
};

export const PLAYMATS = [
  'aria',
  'demonastery',
  'metrix',
  'misteria',
  'pits',
  'savage',
  'solana',
  'volcor',
  'Bare-Fangs-AHS',
  'Erase-Face-AHS',
  'Dusk-Till-Dawn-AHS',
  'Exude-Confidence-AHS',
  'Command-and-Conquer-AHS',
  'Swarming-Gloomveil-AHS',
  'FindCenter'
];
