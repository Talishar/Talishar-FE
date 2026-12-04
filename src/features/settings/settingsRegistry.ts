import * as optConst from 'features/options/constants';
import { DISABLE_EQUIPMENT_GEM_BUTTONS_COOKIE } from 'routes/game/components/elements/gemSlider/equipmentGemPreference';
import { HIDE_EQUIPMENT_VALUES_COOKIE } from 'routes/game/components/elements/valueChip/equipmentValuePreference';
import { DISABLE_ANIMATED_HERO_ART_COOKIE } from 'routes/game/components/elements/heroArt/heroArtCatalog';
import { CLASSIC_HAND_COOKIE } from 'routes/game/components/zones/playerHand/fanLayout';
import { SORT_ZONES_BY_DEFAULT_COOKIE } from 'routes/game/components/zones/cardListZone/zoneSortPreference';
import {
  FORCED_LAYOUT,
  FORCED_LAYOUT_COOKIE
} from 'routes/game/play/forcedLayout/forcedLayout';
import { AUTO_LANDSCAPE_COOKIE, canLockLandscape } from 'utils/gameFullscreen';
import {
  CARD_BORDER_COLORS_COOKIE,
  defaultBorderColor
} from './cardBorderColors';
import {
  CHAT_TEXT_SIZE_COOKIE,
  PROMPT_TEXT_SIZE_COOKIE,
  REDUCED_MOTION_COOKIE,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN
} from './accessibility';
import { COLORBLIND_PRESET } from './colorblindPresets';
import {
  GameSound,
  SOUND_DISABLE_COOKIES,
  SOUND_VOLUME_COOKIE,
  SOUND_VOLUME_MAX,
  SOUND_VOLUME_MIN
} from './soundPreferences';
import {
  DISABLE_MIDDLE_CLICK_PASS_COOKIE,
  DISABLE_SPACE_PASS_COOKIE
} from './passShortcutPreferences';
import { HIDE_LOG_NOISE_COOKIE } from './gameLogPreferences';
import { LEFT_HANDED_COOKIE } from './handedness';
import {
  notificationsSupported,
  PRIORITY_NOTIFICATIONS_COOKIE
} from './priorityNotifications';

export type SettingsSurface = 'account' | 'game';

export type SettingsTabId =
  | 'gameplay'
  | 'cardSpecific'
  | 'interface'
  | 'cosmetics'
  | 'privacy'
  | 'accessibility';

export interface SettingsContext {
  surface: SettingsSurface;
  isSpectator: boolean;
  canUseManualMode: boolean;
  isMobile: boolean;
}

export interface SettingsTab {
  id: SettingsTabId;
  labelKey: string;
}

export interface SettingsGroup {
  id: string;
  tab: SettingsTabId;
  labelKey: string;
  tooltipKey?: string;
}

interface BaseDef {
  key: string;
  group: string;
  labelKey: string;
  tooltipKey?: string;
  visible?: (ctx: SettingsContext) => boolean;
}

export interface ToggleDef extends BaseDef {
  kind: 'toggle';
  storage: 'account' | 'device';
  /** Account setting name, or the cookie name when storage is 'device'. */
  name: string;
  /**
   * Set on device settings that also persist against the account. The cookie
   * stays as the local copy every consumer reads synchronously, and the
   * account row wins whenever the player is signed in.
   */
  accountName?: string;
  /** The stored value is the opposite of what the label says. */
  invert?: boolean;
  defaultOn: boolean;
  /** Turning it on first asks the browser for notification permission. */
  sideEffect?: 'notificationPermission';
}

export interface RadioDef extends BaseDef {
  kind: 'radio';
  storage?: 'device';
  name: string;
  options: Array<{ value: number; labelKey: string }>;
  defaultValue: number;
}

export interface SliderDef extends BaseDef {
  kind: 'slider';
  /** Cookie name. */
  name: string;
  /** Account setting name this cookie syncs to. */
  accountName?: string;
  min: (ctx: SettingsContext) => number;
  max: (ctx: SettingsContext) => number;
  defaultValue: number;
  sideEffect?: 'transparency';
}

export interface CustomDef extends BaseDef {
  kind: 'custom';
  render: 'theme' | 'language';
}

export interface ColorListDef extends BaseDef {
  kind: 'colorList';
  /** Cookie name. Holds only the colors that differ from their default. */
  name: string;
  options: Array<{ id: string; labelKey: string; defaultValue: string }>;
}

export type SettingDef =
  | ToggleDef
  | RadioDef
  | SliderDef
  | CustomDef
  | ColorListDef;

export const SETTINGS_TABS: SettingsTab[] = [
  { id: 'gameplay', labelKey: 'SETTINGS.TABS.GAMEPLAY' },
  { id: 'interface', labelKey: 'SETTINGS.TABS.INTERFACE' },
  { id: 'cosmetics', labelKey: 'SETTINGS.TABS.COSMETICS' },
  { id: 'privacy', labelKey: 'SETTINGS.TABS.PRIVACY' },
  { id: 'accessibility', labelKey: 'SETTINGS.TABS.ACCESSIBILITY' },
  { id: 'cardSpecific', labelKey: 'SETTINGS.TABS.CARD_SPECIFIC' }
];

export const SETTINGS_GROUPS: SettingsGroup[] = [
  { id: 'priority', tab: 'gameplay', labelKey: 'SETTINGS.PRIORITY_SETTINGS' },
  {
    id: 'skipOverrides',
    tab: 'gameplay',
    labelKey: 'SETTINGS.SKIP_OVERRIDES',
    tooltipKey: 'SETTINGS.SKIP_OVERRIDES_TOOLTIP'
  },
  {
    id: 'attackShortcuts',
    tab: 'gameplay',
    labelKey: 'SETTINGS.ATTACK_SHORTCUT_THRESHOLD',
    tooltipKey: 'SETTINGS.ATTACK_SHORTCUT_THRESHOLD_TOOLTIP'
  },
  {
    id: 'matchControls',
    tab: 'gameplay',
    labelKey: 'SETTINGS.GROUPS.MATCH_CONTROLS'
  },
  {
    id: 'shortcuts',
    tab: 'gameplay',
    labelKey: 'SETTINGS.GROUPS.SHORTCUTS'
  },
  {
    id: 'cardModes',
    tab: 'cardSpecific',
    labelKey: 'SETTINGS.GROUPS.CARD_MODES'
  },
  {
    id: 'appearance',
    tab: 'interface',
    labelKey: 'SETTINGS.GROUPS.APPEARANCE'
  },
  {
    id: 'boardLayout',
    tab: 'interface',
    labelKey: 'SETTINGS.GROUPS.BOARD_LAYOUT'
  },
  {
    id: 'forcedMobileLayout',
    tab: 'interface',
    labelKey: 'SETTINGS.FORCE_MOBILE_LAYOUT',
    tooltipKey: 'SETTINGS.FORCE_MOBILE_LAYOUT_TOOLTIP'
  },
  {
    id: 'cardVisuals',
    tab: 'interface',
    labelKey: 'SETTINGS.GROUPS.CARD_VISUALS'
  },
  { id: 'sizing', tab: 'interface', labelKey: 'SETTINGS.GROUPS.SIZING' },
  { id: 'gameLog', tab: 'interface', labelKey: 'SETTINGS.GROUPS.GAME_LOG' },
  { id: 'friends', tab: 'privacy', labelKey: 'SETTINGS.GROUPS.FRIENDS' },
  { id: 'broadcast', tab: 'privacy', labelKey: 'SETTINGS.GROUPS.BROADCAST' },
  {
    id: 'statsSharing',
    tab: 'privacy',
    labelKey: 'SETTINGS.GROUPS.STATS_SHARING',
    tooltipKey: 'SETTINGS.GROUPS.STATS_SHARING_TOOLTIP'
  },
  {
    id: 'colorVision',
    tab: 'accessibility',
    labelKey: 'SETTINGS.COLOR_ACCESSIBILITY_MODE',
    tooltipKey: 'SETTINGS.COLOR_ACCESSIBILITY_MODE_TOOLTIP'
  },
  {
    id: 'accessibility',
    tab: 'accessibility',
    labelKey: 'SETTINGS.GROUPS.ACCESSIBILITY'
  },
  {
    id: 'textSize',
    tab: 'accessibility',
    labelKey: 'SETTINGS.GROUPS.TEXT_SIZE',
    tooltipKey: 'SETTINGS.GROUPS.TEXT_SIZE_TOOLTIP'
  },
  {
    id: 'cardBorderColors',
    tab: 'accessibility',
    labelKey: 'SETTINGS.GROUPS.CARD_BORDER_COLORS'
  },
  { id: 'sound', tab: 'accessibility', labelKey: 'SETTINGS.GROUPS.SOUND' },
  {
    id: 'notifications',
    tab: 'accessibility',
    labelKey: 'SETTINGS.GROUPS.NOTIFICATIONS'
  }
];

const inAMatch = (ctx: SettingsContext) => !ctx.isSpectator;

const borderColorOption = (id: string, labelKey: string) => ({
  id,
  labelKey: `SETTINGS.CARD_BORDER_COLOR_OPTIONS.${labelKey}`,
  defaultValue: defaultBorderColor(id)
});

const textSizeSlider = (
  key: string,
  labelKey: string,
  name: string,
  accountName: string
): SliderDef => ({
  kind: 'slider',
  key,
  group: 'textSize',
  labelKey: `SETTINGS.${labelKey}_TEXT_SIZE`,
  name,
  accountName,
  min: () => Math.round(TEXT_SCALE_MIN * 100),
  max: () => Math.round(TEXT_SCALE_MAX * 100),
  defaultValue: 1
});

const soundToggle = (
  key: string,
  labelKey: string,
  sound: GameSound,
  accountName: string
): ToggleDef => ({
  kind: 'toggle',
  key,
  group: 'sound',
  labelKey: `SETTINGS.SOUND_TOGGLES.${labelKey}`,
  storage: 'device',
  name: SOUND_DISABLE_COOKIES[sound],
  accountName,
  invert: true,
  defaultOn: true
});

export const SETTINGS_DEFS: SettingDef[] = [
  {
    kind: 'radio',
    key: 'holdPriority',
    group: 'priority',
    labelKey: 'SETTINGS.PRIORITY_SETTINGS',
    name: optConst.HOLD_PRIORITY_SETTING,
    defaultValue: optConst.HOLD_PRIORITY_ENUM.AUTO,
    visible: inAMatch,
    options: [
      {
        value: optConst.HOLD_PRIORITY_ENUM.AUTO,
        labelKey: 'SETTINGS.PRIORITY_OPTIONS.AUTO_PASS'
      },
      {
        value: optConst.HOLD_PRIORITY_ENUM.ALWAYS_PASS,
        labelKey: 'SETTINGS.PRIORITY_OPTIONS.ALWAYS_PASS'
      },
      {
        value: optConst.HOLD_PRIORITY_ENUM.ALWAYS_HOLD,
        labelKey: 'SETTINGS.PRIORITY_OPTIONS.ALWAYS_HOLD'
      }
    ]
  },
  {
    kind: 'toggle',
    key: 'gemsOffByDefault',
    group: 'priority',
    labelKey: 'SETTINGS.GEMS_OFF_BY_DEFAULT',
    tooltipKey: 'SETTINGS.GEMS_OFF_BY_DEFAULT_TOOLTIP',
    storage: 'account',
    name: optConst.GEMS_OFF_BY_DEFAULT,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'skipAttackReactions',
    group: 'skipOverrides',
    labelKey: 'SETTINGS.SKIP_ATTACK_REACTIONS',
    storage: 'account',
    name: optConst.SKIP_AR_WINDOW,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'skipDefenseReactions',
    group: 'skipOverrides',
    labelKey: 'SETTINGS.SKIP_DEFENSE_REACTIONS',
    storage: 'account',
    name: optConst.SKIP_DR_WINDOW,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'manualTargeting',
    group: 'skipOverrides',
    labelKey: 'SETTINGS.MANUAL_TARGETING',
    storage: 'account',
    name: optConst.AUTO_TARGET_OPPONENT,
    invert: true,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'radio',
    key: 'attackShortcutThreshold',
    group: 'attackShortcuts',
    labelKey: 'SETTINGS.ATTACK_SHORTCUT_THRESHOLD',
    name: optConst.SHORTCUT_ATTACK_THRESHOLD,
    defaultValue: 0,
    // Owned by the in-game control panel (SkipAllAttacksToggle), which resets
    // it every turn, so it does not belong in the settings menu. Kept here as
    // the record of the setting; flip to inAMatch to show the row again.
    visible: () => false,
    options: [
      { value: 0, labelKey: 'SETTINGS.ATTACK_OPTIONS.NEVER_SKIP' },
      { value: 1, labelKey: 'SETTINGS.ATTACK_OPTIONS.SKIP_ONES' },
      { value: 99, labelKey: 'SETTINGS.ATTACK_OPTIONS.SKIP_ALL' }
    ]
  },
  {
    kind: 'toggle',
    key: 'alwaysAllowUndo',
    group: 'matchControls',
    labelKey: 'SETTINGS.ALWAYS_ALLOW_UNDO',
    storage: 'account',
    name: optConst.ALWAYS_ALLOW_UNDO,
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'autoPitchForced',
    group: 'matchControls',
    labelKey: 'SETTINGS.AUTO_PITCH_FORCED',
    tooltipKey: 'SETTINGS.AUTO_PITCH_FORCED_TOOLTIP',
    storage: 'account',
    name: optConst.AUTO_PITCH_FORCED,
    defaultOn: true,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'requireYesNoAnswer',
    group: 'matchControls',
    labelKey: 'SETTINGS.REQUIRE_YES_NO_ANSWER',
    tooltipKey: 'SETTINGS.REQUIRE_YES_NO_ANSWER_TOOLTIP',
    storage: 'account',
    name: optConst.REQUIRE_YES_NO_ANSWER,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'manualMode',
    group: 'matchControls',
    labelKey: 'SETTINGS.MANUAL_MODE',
    tooltipKey: 'SETTINGS.MANUAL_MODE_TOOLTIP',
    storage: 'account',
    name: optConst.MANUAL_MODE,
    defaultOn: false,
    visible: (ctx) => !ctx.isSpectator && ctx.canUseManualMode
  },
  {
    kind: 'toggle',
    key: 'spacePasses',
    group: 'shortcuts',
    labelKey: 'SETTINGS.SPACE_PASSES',
    storage: 'device',
    name: DISABLE_SPACE_PASS_COOKIE,
    accountName: 'DisableSpacePass',
    invert: true,
    defaultOn: true,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'middleClickPasses',
    group: 'shortcuts',
    labelKey: 'SETTINGS.MIDDLE_CLICK_PASSES',
    storage: 'device',
    name: DISABLE_MIDDLE_CLICK_PASS_COOKIE,
    accountName: 'DisableMiddleClickPass',
    invert: true,
    defaultOn: true,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'manualTunic',
    group: 'cardModes',
    labelKey: 'SETTINGS.MANUAL_TUNIC_MODE',
    tooltipKey: 'SETTINGS.MANUAL_TUNIC_MODE_TOOLTIP',
    storage: 'account',
    name: optConst.MANUAL_TUNIC,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'manualDynamo',
    group: 'cardModes',
    labelKey: 'SETTINGS.MANUAL_DYNAMO_MODE',
    tooltipKey: 'SETTINGS.MANUAL_DYNAMO_MODE_TOOLTIP',
    storage: 'account',
    name: optConst.MANUAL_DYNAMO,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'manualValda',
    group: 'cardModes',
    labelKey: 'SETTINGS.MANUAL_VALDA_MODE',
    tooltipKey: 'SETTINGS.MANUAL_VALDA_MODE_TOOLTIP',
    storage: 'account',
    name: optConst.MANUAL_VALDA,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'custom',
    key: 'theme',
    group: 'appearance',
    labelKey: 'SETTINGS.THEME',
    render: 'theme'
  },
  {
    kind: 'custom',
    key: 'cardsLanguage',
    group: 'appearance',
    labelKey: 'SETTINGS.CARDS_LANGUAGE',
    render: 'language'
  },
  {
    kind: 'toggle',
    key: 'classicHand',
    group: 'appearance',
    labelKey: 'SETTINGS.CLASSIC_HAND',
    tooltipKey: 'SETTINGS.CLASSIC_HAND_TOOLTIP',
    storage: 'device',
    name: CLASSIC_HAND_COOKIE,
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'leftHanded',
    group: 'appearance',
    labelKey: 'SETTINGS.LEFT_HANDED',
    tooltipKey: 'SETTINGS.LEFT_HANDED_TOOLTIP',
    storage: 'device',
    name: LEFT_HANDED_COOKIE,
    accountName: 'LeftHanded',
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'autoLandscapeMobile',
    group: 'appearance',
    labelKey: 'SETTINGS.AUTO_LANDSCAPE_MOBILE',
    tooltipKey: 'SETTINGS.AUTO_LANDSCAPE_MOBILE_TOOLTIP',
    storage: 'device',
    name: AUTO_LANDSCAPE_COOKIE,
    defaultOn: false,
    visible: () => canLockLandscape()
  },
  {
    kind: 'toggle',
    key: 'equipmentValues',
    group: 'appearance',
    labelKey: 'SETTINGS.EQUIPMENT_VALUES_MOBILE',
    tooltipKey: 'SETTINGS.EQUIPMENT_VALUES_MOBILE_TOOLTIP',
    storage: 'device',
    name: HIDE_EQUIPMENT_VALUES_COOKIE,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'radio',
    key: 'forcedMobileLayout',
    group: 'forcedMobileLayout',
    labelKey: 'SETTINGS.FORCE_MOBILE_LAYOUT',
    storage: 'device',
    name: FORCED_LAYOUT_COOKIE,
    defaultValue: FORCED_LAYOUT.NONE,
    options: [
      {
        value: FORCED_LAYOUT.NONE,
        labelKey: 'SETTINGS.FORCE_MOBILE_LAYOUT_OPTIONS.NO'
      },
      {
        value: FORCED_LAYOUT.PHONE,
        labelKey: 'SETTINGS.FORCE_MOBILE_LAYOUT_OPTIONS.PHONE'
      },
      {
        value: FORCED_LAYOUT.TABLET,
        labelKey: 'SETTINGS.FORCE_MOBILE_LAYOUT_OPTIONS.TABLET'
      }
    ]
  },
  {
    kind: 'toggle',
    key: 'mirroredBoardLayout',
    group: 'boardLayout',
    labelKey: 'SETTINGS.MIRROR_OPPONENT_BOARD',
    storage: 'account',
    name: optConst.MIRRORED_BOARD_LAYOUT,
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'mirroredPlayerBoardLayout',
    group: 'boardLayout',
    labelKey: 'SETTINGS.MIRROR_PLAYER_BOARD',
    storage: 'account',
    name: optConst.MIRRORED_PLAYER_BOARD_LAYOUT,
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'alwaysShowCounters',
    group: 'boardLayout',
    labelKey: 'SETTINGS.ALWAYS_SHOW_COUNTERS_ON_ZONES',
    storage: 'account',
    name: optConst.ALWAYS_SHOW_COUNTERS,
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'sortZonesByDefault',
    group: 'boardLayout',
    labelKey: 'SETTINGS.SORT_ZONES_BY_DEFAULT',
    tooltipKey: 'SETTINGS.SORT_ZONES_BY_DEFAULT_TOOLTIP',
    storage: 'device',
    name: SORT_ZONES_BY_DEFAULT_COOKIE,
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'hideLogNoise',
    group: 'gameLog',
    labelKey: 'SETTINGS.HIDE_LOG_NOISE',
    tooltipKey: 'SETTINGS.HIDE_LOG_NOISE_TOOLTIP',
    storage: 'device',
    name: HIDE_LOG_NOISE_COOKIE,
    accountName: 'HideLogNoise',
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'priorityNotifications',
    group: 'notifications',
    labelKey: 'SETTINGS.PRIORITY_NOTIFICATIONS',
    tooltipKey: 'SETTINGS.PRIORITY_NOTIFICATIONS_TOOLTIP',
    storage: 'device',
    name: PRIORITY_NOTIFICATIONS_COOKIE,
    defaultOn: false,
    sideEffect: 'notificationPermission',
    visible: () => notificationsSupported()
  },
  {
    kind: 'toggle',
    key: 'alternateArt',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.ALTERNATE_ART',
    storage: 'account',
    name: optConst.DISABLE_ALT_ARTS,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'layerGoAgainIcon',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.LAYER_GO_AGAIN_ICON',
    tooltipKey: 'SETTINGS.LAYER_GO_AGAIN_ICON_TOOLTIP',
    storage: 'account',
    name: optConst.HIDE_LAYER_GO_AGAIN,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'heroIntroAnimation',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.HERO_INTRO_ANIMATION',
    storage: 'account',
    name: optConst.DISABLE_HERO_INTRO,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'animatedHeroArt',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.ANIMATED_HERO_ART',
    tooltipKey: 'SETTINGS.ANIMATED_HERO_ART_TOOLTIP',
    storage: 'device',
    name: DISABLE_ANIMATED_HERO_ART_COOKIE,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'particleEffects',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.PARTICLE_EFFECTS',
    storage: 'device',
    name: 'disableParticles',
    accountName: 'DisableParticles',
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'cardHoverTilt',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.CARD_HOVER_TILT',
    storage: 'device',
    name: 'disableCardTilt',
    accountName: 'DisableCardTilt',
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'effectPopups',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.EFFECT_POPUPS',
    tooltipKey: 'SETTINGS.EFFECT_POPUPS_TOOLTIP',
    storage: 'device',
    name: 'disableEffectPopups',
    accountName: 'DisableEffectPopups',
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'tapToPreviewPlay',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.TAP_TO_PREVIEW_BEFORE_PLAYING_MOBILE',
    storage: 'device',
    name: 'tapToPreviewPlay',
    accountName: 'TapToPreviewPlay',
    defaultOn: false
  },
  {
    kind: 'toggle',
    key: 'equipmentGemButtons',
    group: 'cardVisuals',
    labelKey: 'SETTINGS.EQUIPMENT_GEM_BUTTONS',
    tooltipKey: 'SETTINGS.EQUIPMENT_GEM_BUTTONS_TOOLTIP',
    storage: 'device',
    name: DISABLE_EQUIPMENT_GEM_BUTTONS_COOKIE,
    accountName: 'DisableEquipmentGemButtons',
    invert: true,
    defaultOn: true
  },
  {
    kind: 'slider',
    key: 'cardSize',
    group: 'sizing',
    labelKey: 'SETTINGS.CARD_SIZE',
    name: 'cardSize',
    accountName: 'CardSize',
    min: (ctx) => (ctx.isMobile ? 100 : 50),
    max: () => 150,
    defaultValue: 1
  },
  {
    kind: 'slider',
    key: 'hoverImageSize',
    group: 'sizing',
    labelKey: 'SETTINGS.CARD_PREVIEW_SIZE',
    name: 'hoverImageSize',
    accountName: 'HoverImageSize',
    min: (ctx) => (ctx.isMobile ? 50 : 75),
    max: (ctx) => (ctx.isMobile ? 100 : 125),
    defaultValue: 1
  },
  {
    kind: 'slider',
    key: 'transparencyIntensity',
    group: 'sizing',
    labelKey: 'SETTINGS.TRANSPARENCY',
    name: 'transparencyIntensity',
    accountName: 'TransparencyIntensity',
    min: () => 75,
    max: () => 100,
    defaultValue: 1,
    sideEffect: 'transparency'
  },
  {
    kind: 'slider',
    key: 'playmatIntensity',
    group: 'sizing',
    labelKey: 'SETTINGS.PLAYMAT_INTENSITY',
    name: 'playmatIntensity',
    accountName: 'PlaymatIntensity',
    min: () => 10,
    max: () => 100,
    defaultValue: 0.65
  },
  {
    kind: 'toggle',
    key: 'hideHandFromFriends',
    group: 'friends',
    labelKey: 'SETTINGS.HIDE_HAND_FROM_FRIENDS',
    tooltipKey: 'SETTINGS.HIDE_HAND_FROM_FRIENDS_TOOLTIP',
    storage: 'account',
    name: optConst.HIDE_HAND_FROM_FRIENDS,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'hideGamesFromFriends',
    group: 'friends',
    labelKey: 'SETTINGS.HIDE_GAMES_FROM_FRIENDS',
    tooltipKey: 'SETTINGS.HIDE_GAMES_FROM_FRIENDS_TOOLTIP',
    storage: 'account',
    name: optConst.HIDE_GAMES_FROM_FRIENDS,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'appearOffline',
    group: 'friends',
    labelKey: 'SETTINGS.APPEAR_OFFLINE',
    tooltipKey: 'SETTINGS.APPEAR_OFFLINE_TOOLTIP',
    storage: 'account',
    name: optConst.APPEAR_OFFLINE,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'streamerMode',
    group: 'broadcast',
    labelKey: 'SETTINGS.STREAMER_MODE',
    storage: 'account',
    name: optConst.IS_STREAMER_MODE,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'casterMode',
    group: 'broadcast',
    labelKey: 'SETTINGS.CASTER_MODE',
    tooltipKey: 'SETTINGS.CASTER_MODE_TOOLTIP',
    storage: 'account',
    name: optConst.IS_CASTER_MODE,
    defaultOn: false,
    visible: inAMatch
  },
  {
    kind: 'toggle',
    key: 'fabraryStats',
    group: 'statsSharing',
    labelKey: 'SETTINGS.FABRARY_STATS',
    storage: 'account',
    name: optConst.DISABLE_STATS,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'toggle',
    key: 'globalStats',
    group: 'statsSharing',
    labelKey: 'SETTINGS.GLOBAL_STATS',
    tooltipKey: 'SETTINGS.GLOBAL_STATS_TOOLTIP',
    storage: 'account',
    name: optConst.DISABLE_FABINSIGHTS,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'radio',
    key: 'colorAccessibilityMode',
    group: 'colorVision',
    labelKey: 'SETTINGS.COLOR_ACCESSIBILITY_MODE',
    name: optConst.COLORBLIND_MODE,
    defaultValue: COLORBLIND_PRESET.OFF,
    options: [
      {
        value: COLORBLIND_PRESET.OFF,
        labelKey: 'SETTINGS.COLOR_ACCESSIBILITY_OPTIONS.OFF'
      },
      {
        value: COLORBLIND_PRESET.STANDARD,
        labelKey: 'SETTINGS.COLOR_ACCESSIBILITY_OPTIONS.STANDARD'
      },
      {
        value: COLORBLIND_PRESET.DEUTERANOPIA,
        labelKey: 'SETTINGS.COLOR_ACCESSIBILITY_OPTIONS.DEUTERANOPIA'
      },
      {
        value: COLORBLIND_PRESET.PROTANOPIA,
        labelKey: 'SETTINGS.COLOR_ACCESSIBILITY_OPTIONS.PROTANOPIA'
      },
      {
        value: COLORBLIND_PRESET.TRITANOPIA,
        labelKey: 'SETTINGS.COLOR_ACCESSIBILITY_OPTIONS.TRITANOPIA'
      }
    ]
  },
  {
    kind: 'toggle',
    key: 'reducedMotion',
    group: 'accessibility',
    labelKey: 'SETTINGS.REDUCED_MOTION',
    tooltipKey: 'SETTINGS.REDUCED_MOTION_TOOLTIP',
    storage: 'device',
    name: REDUCED_MOTION_COOKIE,
    accountName: 'ReducedMotion',
    defaultOn: false
  },
  textSizeSlider(
    'promptTextSize',
    'PROMPT',
    PROMPT_TEXT_SIZE_COOKIE,
    'PromptTextSize'
  ),
  textSizeSlider('chatTextSize', 'CHAT', CHAT_TEXT_SIZE_COOKIE, 'ChatTextSize'),
  {
    kind: 'toggle',
    key: 'holdToAutoPass',
    group: 'accessibility',
    labelKey: 'SETTINGS.HOLD_TO_AUTO_PASS',
    tooltipKey: 'SETTINGS.HOLD_TO_AUTO_PASS_TOOLTIP',
    storage: 'account',
    name: optConst.DISABLE_HOLD_TO_AUTO_PASS,
    invert: true,
    defaultOn: false
  },
  {
    kind: 'colorList',
    key: 'cardBorderColors',
    group: 'cardBorderColors',
    labelKey: 'SETTINGS.CARD_BORDER_COLORS',
    tooltipKey: 'SETTINGS.CARD_BORDER_COLORS_TOOLTIP',
    name: CARD_BORDER_COLORS_COOKIE,
    options: [
      borderColorOption('6', 'PLAYABLE'),
      borderColorOption('8', 'SELECTABLE'),
      borderColorOption('1', 'YOURS'),
      borderColorOption('2', 'OPPONENTS'),
      borderColorOption('3', 'BONUS_ACTIVE'),
      borderColorOption('7', 'PLAYABLE_FROM_ZONE'),
      borderColorOption('5', 'BUFFED'),
      borderColorOption('9', 'DISCARD_DESTROY'),
      borderColorOption('10', 'HERO_READY'),
      borderColorOption('4', 'LINKED_OBJECT')
    ]
  },
  {
    kind: 'toggle',
    key: 'gameSounds',
    group: 'sound',
    labelKey: 'SETTINGS.GAME_SOUNDS',
    storage: 'account',
    name: optConst.MUTE_SOUND,
    invert: true,
    defaultOn: true
  },
  {
    kind: 'slider',
    key: 'soundVolume',
    group: 'sound',
    labelKey: 'SETTINGS.SOUND_VOLUME',
    name: SOUND_VOLUME_COOKIE,
    accountName: 'SoundVolume',
    min: () => Math.round(SOUND_VOLUME_MIN * 100),
    max: () => Math.round(SOUND_VOLUME_MAX * 100),
    defaultValue: 1
  },
  soundToggle('prioritySound', 'PRIORITY', 'priority', 'DisablePrioritySound'),
  soundToggle('shuffleSound', 'SHUFFLE', 'shuffle', 'DisableShuffleSound'),
  soundToggle(
    'handReorderSound',
    'HAND_REORDER',
    'handReorder',
    'DisableHandReorderSound'
  ),
  soundToggle(
    'playerJoinedSound',
    'PLAYER_JOINED',
    'playerJoined',
    'DisablePlayerJoinedSound'
  )
];

export const DEVICE_SETTING_COOKIES = Array.from(
  new Set(
    SETTINGS_DEFS.filter(
      (def): def is ToggleDef | SliderDef | RadioDef | ColorListDef =>
        def.kind === 'slider' ||
        def.kind === 'colorList' ||
        ((def.kind === 'toggle' || def.kind === 'radio') &&
          def.storage === 'device')
    ).map((def) => def.name)
  )
);

export const isDeviceScoped = (def: SettingDef) =>
  def.kind === 'slider' ||
  def.kind === 'colorList' ||
  ((def.kind === 'toggle' || def.kind === 'radio') && def.storage === 'device');

/** Device settings that mirror to an account row when the player is signed in. */
export const SYNCED_DEFS = SETTINGS_DEFS.filter(
  (def): def is ToggleDef | SliderDef =>
    (def.kind === 'toggle' || def.kind === 'slider') &&
    Boolean((def as ToggleDef | SliderDef).accountName)
);

export const getVisibleDefs = (ctx: SettingsContext) =>
  SETTINGS_DEFS.filter((def) => def.visible?.(ctx) ?? true);
