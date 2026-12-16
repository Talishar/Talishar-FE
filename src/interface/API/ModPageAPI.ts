// Mod Page API interfaces

import { PageVisitKey } from 'features/settings/pageVisits';

export interface BanPlayerByIPRequest {
  ipToBan: string;
  playerNumberToBan: string;
}

export interface BanIPDirectRequest {
  directIPToBan: string;
}

export interface UnbanIPRequest {
  ipToUnban: string;
}

export interface BanPlayerByNameRequest {
  playerToBan: string;
}

export interface UnbanPlayerRequest {
  playerToUnban: string;
}

export interface DeleteUsernameRequest {
  usernameToDelete: string;
}

export interface CloseGameRequest {
  gameToClose: string;
}

export interface ResetAllRustCountersResponse {
  success: boolean;
  usersReset: number;
  message?: string;
}

export interface BannedPlayersResponse {
  bannedPlayers: string[];
}

export interface BannedIPsResponse {
  bannedIPs: string[];
}

export interface RecentAccountsResponse {
  recentAccounts: string[];
}

export interface LinkedAccount {
  username: string;
  ip: string;
  linkedTo: string;
  lastSeen?: string;
}

export interface DismissBanEvaderRequest {
  username: string;
  ips: string[];
}

export interface TopSpectator {
  username: string;
  gameCount: number;
}

export type TopSpectatorRange = 1 | 7 | 14;

export interface TopSpectatorsResponse {
  days: TopSpectatorRange;
  spectators: TopSpectator[] | null;
  error?: string;
}

export interface DismissSpectatorRequest {
  username: string;
}

export interface ModPageDataResponse {
  bannedPlayers: string[];
  bannedIPs: string[];
  recentAccounts: string[];
  linkedAccounts?: LinkedAccount[];
  bannedPlayerIPs?: Record<string, string[]>;
  ipAccountCounts?: Record<string, number>;
}

export interface SearchUsernamesRequest {
  searchQuery: string;
}

export interface UserSearchResult {
  username: string;
  email: string;
}

export interface SearchUsernamesResponse {
  users: UserSearchResult[];
}

export type AdReportRange = 1 | 7 | 30 | 90;
export type AdDevice = 'desktop' | 'mobile';

export interface AdSlotStat {
  page: string;
  placement: string;
  device: AdDevice;
  mounts: number;
  seen: number;
  visibleMs: number;
  requests: number;
  filled: number;
  viewable: number;
  clicks: number;
  prebidWins: number;
  prebidMicros: number;
  estMicros: number;
  pricedFills: number;
}

export interface AdPageStat {
  page: string;
  device: AdDevice;
  views: number;
  visibleMs: number;
  adblockViews: number;
}

export interface AdBidderStat {
  bidder: string;
  device: AdDevice;
  bids: number;
  wins: number;
  winMicros: number;
}

export interface AdDailyStat {
  day: string;
  device: AdDevice;
  views: number;
  estMicros: number;
  unpricedFills: number;
  displayImpressions?: number;
  videoImpressions: number;
  videoViewable?: number;
  videoStarts?: number;
  videoCompletes?: number;
  rewardedShows: number;
  rewardedCloses?: number;
  rewardedGrants?: number;
}

export interface AdEventStat {
  page: string;
  placement: string;
  device: AdDevice;
  event: string;
  count: number;
}

export interface AdReportResponse {
  days: AdReportRange;
  since: string;
  slots: AdSlotStat[];
  pages: AdPageStat[];
  bidders: AdBidderStat[];
  events: AdEventStat[];
  daily: AdDailyStat[];
  error?: string;
}

export type GameHealthRange = 1 | 7 | 30 | 90;

export interface MisclickContext {
  context: string;
  contextName: string;
  isCard: boolean;
  inputs: number;
  undos: number;
  fastUndos: number;
  prevInputs: number;
  prevUndos: number;
  prevFastUndos: number;
}

export interface MisclickStat {
  phase: string;
  mode: number;
  inputs: number;
  undos: number;
  fastUndos: number;
  prevInputs: number;
  prevUndos: number;
  prevFastUndos: number;
  avgUndoMs: number;
  score: number;
  contexts: MisclickContext[];
}

export interface SuspectCardStat {
  cardID: string;
  cardName: string;
  games: number;
  fixGames: number;
  prevGames: number;
  prevFixGames: number;
  score: number;
  life: number;
  ap: number;
  resources: number;
  draws: number;
  cards: number;
  arsenal: number;
  bugs: number;
}

export interface GameHealthReportResponse {
  days: GameHealthRange;
  since: string;
  previousSince: string | null;
  games: number;
  inputs: number;
  undos: number;
  fastUndos: number;
  minInputs?: number;
  minFixGames?: number;
  misclicks: MisclickStat[];
  cards: SuspectCardStat[];
  error?: string;
}

export type SettingsAdoptionRange = 1 | 7 | 14 | 30 | 90;
export type SettingsAdoptionDevice = 'phone' | 'tablet' | 'desktop';
export type SettingsAdoptionOrientation = 'portrait' | 'landscape';

/** How many browsers had this value on this day (one snapshot per browser per day). */
export interface SettingsAdoptionRow {
  day: string;
  setting: string;
  value: string;
  device: SettingsAdoptionDevice;
  orientation: SettingsAdoptionOrientation;
  browsers: number;
}

export interface SettingsAdoptionRequest {
  days: SettingsAdoptionRange;
  settings: string[];
  by?: 'period';
}

export interface SettingsAdoptionReportResponse {
  days: SettingsAdoptionRange;
  since: string;
  settings: string[];
  rows: SettingsAdoptionRow[];
  by?: 'day' | 'period';
  error?: string;
}

export interface PageVisitsRow {
  day: string;
  page: PageVisitKey;
  device: SettingsAdoptionDevice;
  orientation: SettingsAdoptionOrientation;
  visits: number;
  players: number;
}

export interface PageVisitsRequest {
  days: SettingsAdoptionRange;
}

export interface PageVisitsReportResponse {
  days: SettingsAdoptionRange;
  since: string;
  rows: PageVisitsRow[];
  error?: string;
}

export type HeroArtReportDays = 14 | 30;

/** Supporters' first games of the day; `animated` is a subset of `played`. */
export interface HeroArtPlayedRow {
  day: string;
  device: SettingsAdoptionDevice;
  orientation: SettingsAdoptionOrientation;
  played: number;
  animated: number;
}

export interface HeroArtDecksRow {
  day: string;
  players: number;
}

export interface HeroArtHeroRow {
  hero: string;
  on: number;
  off: number;
}

export interface HeroArtVideoRow {
  day: string;
  device: SettingsAdoptionDevice;
  on: number;
  off: number;
}

export interface HeroArtReportRequest {
  days: HeroArtReportDays;
}

export interface HeroArtReportResponse {
  days: number;
  since: string;
  played: HeroArtPlayedRow[];
  decks: HeroArtDecksRow[];
  heroes: { day: string | null; rows: HeroArtHeroRow[] };
  video: HeroArtVideoRow[];
  error?: string;
}
