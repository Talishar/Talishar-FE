import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  claimSnapshotDay,
  releaseSnapshotDay,
  sendSettingsSnapshot,
  SettingsSnapshot,
  snapshotDefs,
  snapshotDevice,
  snapshotOrientation,
  snapshotValue,
  SnapshotReader,
  utcDay
} from './settingsSnapshot';
import {
  RadioDef,
  SETTINGS_DEFS,
  SETTINGS_GROUPS,
  SettingsContext,
  SliderDef,
  ToggleDef
} from './settingsRegistry';
import { ADOPTION_FEATURE_KEYS } from 'routes/mod/settingsAdoptionFeatures';

const DAY_KEY = 'talishar.settingsSnapshotDay';

const playerContext: SettingsContext = {
  surface: 'game',
  isSpectator: false,
  canUseManualMode: true,
  isMobile: false
};

const findDef = <T>(kind: string) =>
  SETTINGS_DEFS.find((def) => def.kind === kind) as unknown as T;

const reader = (values: {
  on?: boolean;
  radio?: number;
  slider?: number;
}): SnapshotReader => ({
  isOn: () => values.on ?? false,
  getRadio: () => values.radio ?? 0,
  getSlider: () => values.slider ?? 0
});

const setScreen = (width: number, height: number) => {
  Object.defineProperty(window.screen, 'width', {
    value: width,
    configurable: true
  });
  Object.defineProperty(window.screen, 'height', {
    value: height,
    configurable: true
  });
};

const setMedia = (matching: string[]) => {
  vi.mocked(window.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: matching.includes(query),
        media: query
      } as MediaQueryList)
  );
};

describe('settings snapshot values', () => {
  it('sends toggles as on/off, as the player sees them', () => {
    const toggle = findDef<ToggleDef>('toggle');
    expect(snapshotValue(toggle, reader({ on: true }))).toBe('on');
    expect(snapshotValue(toggle, reader({ on: false }))).toBe('off');
  });

  it('sends a radio as its option number', () => {
    const radio = findDef<RadioDef>('radio');
    expect(snapshotValue(radio, reader({ radio: 2 }))).toBe('2');
  });

  it('sends a slider as a percent rounded to 10', () => {
    const slider = findDef<SliderDef>('slider');
    expect(snapshotValue(slider, reader({ slider: 1 }))).toBe('100');
    expect(snapshotValue(slider, reader({ slider: 0.65 }))).toBe('70');
    expect(snapshotValue(slider, reader({ slider: 0.04 }))).toBe('0');
  });

  it('skips values that are not usable numbers', () => {
    const radio = findDef<RadioDef>('radio');
    expect(snapshotValue(radio, reader({ radio: NaN }))).toBeNull();
    expect(snapshotValue(radio, reader({ radio: -1 }))).toBeNull();
  });
});

describe('settings in a snapshot', () => {
  it('sends only the settings the Settings tab follows', () => {
    const sent = snapshotDefs(playerContext).map((def) => def.key);
    const visibleListed = SETTINGS_DEFS.filter(
      (def) =>
        ADOPTION_FEATURE_KEYS.includes(def.key) &&
        (def.visible?.(playerContext) ?? true)
    ).map((def) => def.key);

    expect(sent).toEqual(visibleListed);
    expect(sent).toContain('classicHand');
    expect(sent).toContain('forcedMobileLayout');
  });

  it('never sends a setting outside the list, privacy choices included', () => {
    const privacyGroups = new Set(
      SETTINGS_GROUPS.filter((group) => group.tab === 'privacy').map(
        (group) => group.id
      )
    );
    const sent = snapshotDefs(playerContext);

    expect(sent.some((def) => privacyGroups.has(def.group))).toBe(false);
    ['leftHanded', 'soundVolume', 'streamerMode', 'holdPriority'].forEach(
      (key) => expect(sent.map((def) => def.key)).not.toContain(key)
    );
  });

  it('leaves out settings hidden on this device', () => {
    const hidden = SETTINGS_DEFS.filter(
      (def) => def.visible && !def.visible(playerContext)
    ).map((def) => def.key);
    const sent = snapshotDefs(playerContext).map((def) => def.key);

    expect(hidden.length).toBeGreaterThan(0);
    hidden.forEach((key) => expect(sent).not.toContain(key));
  });
});

describe('device and orientation', () => {
  afterEach(() => setMedia([]));

  it('counts a mouse or trackpad as desktop, whatever the screen size', () => {
    setMedia([]);
    setScreen(390, 844);
    expect(snapshotDevice()).toBe('desktop');
  });

  it('counts a touch screen under 600 px on the short side as a phone', () => {
    setMedia(['(pointer: coarse)']);
    setScreen(844, 390);
    expect(snapshotDevice()).toBe('phone');
  });

  it('counts a touch screen of 600 px or more as a tablet', () => {
    setMedia(['(pointer: coarse)']);
    setScreen(768, 1024);
    expect(snapshotDevice()).toBe('tablet');
  });

  it('reads the orientation from the window', () => {
    setMedia(['(orientation: landscape)']);
    expect(snapshotOrientation()).toBe('landscape');
    setMedia([]);
    expect(snapshotOrientation()).toBe('portrait');
  });
});

describe('once a day', () => {
  beforeEach(() => window.localStorage.removeItem(DAY_KEY));

  it('uses the UTC day, as the server does', () => {
    expect(utcDay(new Date('2026-12-05T23:30:00-05:00'))).toBe('2026-12-06');
    expect(utcDay(new Date('2026-12-06T00:30:00+01:00'))).toBe('2026-12-05');
  });

  it('sends the first snapshot of the day only', () => {
    const today = new Date('2026-12-05T10:00:00Z');
    expect(claimSnapshotDay(today)).toBe(true);
    expect(claimSnapshotDay(new Date('2026-12-05T22:00:00Z'))).toBe(false);
    expect(claimSnapshotDay(new Date('2026-12-06T00:01:00Z'))).toBe(true);
  });

  it('sends nothing when the browser cannot keep the note', () => {
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('storage is full');
      });
    expect(claimSnapshotDay(new Date('2026-12-05T10:00:00Z'))).toBe(false);
    setItem.mockRestore();
  });
});

describe('taking back the day', () => {
  beforeEach(() => window.localStorage.removeItem(DAY_KEY));

  it('frees the day after a failed send, so the next game tries again', () => {
    const claimedAt = new Date('2026-12-05T23:59:59Z');
    expect(claimSnapshotDay(claimedAt)).toBe(true);
    releaseSnapshotDay(claimedAt);
    expect(claimSnapshotDay(new Date('2026-12-05T23:59:59Z'))).toBe(true);
  });

  it('leaves a newer day alone', () => {
    window.localStorage.setItem(DAY_KEY, '2026-12-06');
    releaseSnapshotDay(new Date('2026-12-05T10:00:00Z'));
    expect(window.localStorage.getItem(DAY_KEY)).toBe('2026-12-06');
  });
});

describe('sending', () => {
  const snapshot: SettingsSnapshot = {
    d: 'desktop',
    o: 'landscape',
    s: [['classicHand', 'off']]
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the snapshot without cookies and reports success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null));
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendSettingsSnapshot(snapshot)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('APIs/SettingsMetrics.php'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'omit',
        body: JSON.stringify(snapshot)
      })
    );
  });

  it('reports a request that never got through', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    );
    await expect(sendSettingsSnapshot(snapshot)).resolves.toBe(false);
  });
});
