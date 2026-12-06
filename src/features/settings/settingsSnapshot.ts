// Anonymous settings snapshot, sent once a day at the start of the first game.
// Nothing identifies the player. Server side: APIs/SettingsMetrics.php.
import { BACKEND_URL, URL_END_POINT } from 'appConstants';
import { frameHost } from 'routes/game/play/forcedLayout/forcedLayout';
import { ADOPTION_FEATURE_KEYS } from 'routes/mod/settingsAdoptionFeatures';
import {
  RadioDef,
  SETTINGS_DEFS,
  SETTINGS_GROUPS,
  SettingsContext,
  SliderDef,
  ToggleDef
} from './settingsRegistry';

export type SnapshotDevice = 'phone' | 'tablet' | 'desktop';
export type SnapshotOrientation = 'portrait' | 'landscape';

export interface SettingsSnapshot {
  d: SnapshotDevice;
  o: SnapshotOrientation;
  s: Array<[string, string]>;
}

/** Reads a setting's current value the way the settings panel shows it. */
export interface SnapshotReader {
  isOn: (def: ToggleDef) => boolean;
  getRadio: (def: RadioDef) => number;
  getSlider: (def: SliderDef) => number;
}

export type SnapshotDef = ToggleDef | RadioDef | SliderDef;

const SENT_DAY_KEY = 'talishar.settingsSnapshotDay';
// Phones are about 360-430 px on the short side, the smallest tablets 600+.
const PHONE_MAX_SHORT_SIDE = 600;

// Privacy choices are left out on purpose.
const PRIVACY_GROUPS = new Set(
  SETTINGS_GROUPS.filter((group) => group.tab === 'privacy').map(
    (group) => group.id
  )
);

export const REPORTED_DEFS: SnapshotDef[] = SETTINGS_DEFS.filter(
  (def): def is SnapshotDef =>
    (def.kind === 'toggle' || def.kind === 'radio' || def.kind === 'slider') &&
    !PRIVACY_GROUPS.has(def.group)
);

export const REPORTED_KEYS = REPORTED_DEFS.map((def) => def.key);

// With the forced mobile layout the game runs in a phone-sized frame, so the
// frame's own orientation says nothing about the real screen. Both read the
// page around it.
const mainWindow = (): Window => (frameHost ? window.parent : window);

export const snapshotDevice = (): SnapshotDevice => {
  const win = mainWindow();
  if (!win.matchMedia('(pointer: coarse)').matches) return 'desktop';
  const shortSide = Math.min(win.screen.width, win.screen.height);
  return shortSide < PHONE_MAX_SHORT_SIDE ? 'phone' : 'tablet';
};

export const snapshotOrientation = (): SnapshotOrientation =>
  mainWindow().matchMedia('(orientation: landscape)').matches
    ? 'landscape'
    : 'portrait';

/**
 * Anything hidden on this device is left out, so a missing button doesn't
 * count as "off".
 */
export const snapshotDefs = (ctx: SettingsContext): SnapshotDef[] =>
  REPORTED_DEFS.filter((def) => def.visible?.(ctx) ?? true);

/**
 * Toggles send "on"/"off" as the player sees them, radios their number.
 * Sliders hold a fraction (1 = 100%) and send a percent rounded to 10.
 */
export const snapshotValue = (
  def: SnapshotDef,
  reader: SnapshotReader
): string | null => {
  if (def.kind === 'toggle') return reader.isOn(def) ? 'on' : 'off';
  const value =
    def.kind === 'radio'
      ? reader.getRadio(def)
      : Math.round(reader.getSlider(def) * 10) * 10;
  return Number.isFinite(value) && value >= 0
    ? String(Math.round(value))
    : null;
};

// An older server keeps only the first 16 pairs, so followed features go first.
const followedFirst = (defs: SnapshotDef[]): SnapshotDef[] => [
  ...defs.filter((def) => ADOPTION_FEATURE_KEYS.includes(def.key)),
  ...defs.filter((def) => !ADOPTION_FEATURE_KEYS.includes(def.key))
];

export const buildSettingsSnapshot = (
  ctx: SettingsContext,
  reader: SnapshotReader
): SettingsSnapshot => ({
  d: snapshotDevice(),
  o: snapshotOrientation(),
  s: followedFirst(snapshotDefs(ctx)).flatMap(
    (def): Array<[string, string]> => {
      const value = snapshotValue(def, reader);
      return value === null ? [] : [[def.key, value]];
    }
  )
});

/** The day as the server counts it (UTC), e.g. "2026-12-05". */
export const utcDay = (now: Date = new Date()): string =>
  now.toISOString().slice(0, 10);

/**
 * Notes today's date and says whether this is the first snapshot today. A
 * browser that can't keep the note sends nothing, so it never counts twice.
 */
export const claimSnapshotDay = (now: Date = new Date()): boolean => {
  const today = utcDay(now);
  try {
    if (window.localStorage.getItem(SENT_DAY_KEY) === today) return false;
    window.localStorage.setItem(SENT_DAY_KEY, today);
    return window.localStorage.getItem(SENT_DAY_KEY) === today;
  } catch {
    return false;
  }
};

/**
 * Takes back the note after a failed send, so the next game tries again. Pass
 * the same time as to claimSnapshotDay, so a send that fails just after UTC
 * midnight still frees the right day.
 */
export const releaseSnapshotDay = (claimedAt: Date) => {
  try {
    if (window.localStorage.getItem(SENT_DAY_KEY) === utcDay(claimedAt)) {
      window.localStorage.removeItem(SENT_DAY_KEY);
    }
  } catch {
    // Nothing to take back.
  }
};

/**
 * Sends the snapshot without cookies and says whether it reached the server.
 * With `no-cors` the answer can't be read, but the request still fails when it
 * never got there (offline, blocked). Unlike the ad stats this doesn't use
 * navigator.sendBeacon: a beacon always carries the site's cookies and never
 * tells whether it arrived.
 */
export const sendSettingsSnapshot = async (
  snapshot: SettingsSnapshot
): Promise<boolean> => {
  try {
    await fetch(`${BACKEND_URL}${URL_END_POINT.SETTINGS_METRICS}`, {
      method: 'POST',
      body: JSON.stringify(snapshot),
      keepalive: true,
      credentials: 'omit',
      mode: 'no-cors'
    });
    return true;
  } catch {
    return false;
  }
};
