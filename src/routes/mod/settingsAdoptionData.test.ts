import { SettingsAdoptionRow } from 'interface/API/ModPageAPI';
import { ADOPTION_FEATURES } from './settingsAdoptionFeatures';
import {
  dailyPoints,
  filterRows,
  formatShare,
  periodDays,
  periodUsage,
  shareOf
} from './settingsAdoptionData';

const row = (
  day: string,
  setting: string,
  value: string,
  browsers: number,
  device: SettingsAdoptionRow['device'] = 'desktop',
  orientation: SettingsAdoptionRow['orientation'] = 'landscape'
): SettingsAdoptionRow => ({
  day,
  setting,
  value,
  device,
  orientation,
  browsers
});

const shares = (rows: SettingsAdoptionRow[]) => {
  const usage = periodUsage(rows, ADOPTION_FEATURES);
  return Object.fromEntries(
    ADOPTION_FEATURES.map((feature) => [
      feature.key,
      formatShare(shareOf(usage.get(feature.key) ?? { using: 0, total: 0 }))
    ])
  );
};

// The data used for the local check on 2026-12-05: desktop every day for a
// week (fanned hand on 10 - d of 10, forced phone layout on 1 of 10), plus
// four phones today.
const week = periodDays('2026-11-29', 7);
const checkRows: SettingsAdoptionRow[] = [
  ...week.flatMap((day, index) => {
    const d = 6 - index;
    return [
      row(day, 'classicHand', 'off', 10 - d),
      ...(d > 0 ? [row(day, 'classicHand', 'on', d)] : []),
      row(day, 'forcedMobileLayout', '0', 9),
      row(day, 'forcedMobileLayout', '1', 1)
    ];
  }),
  row('2026-12-05', 'classicHand', 'off', 3, 'phone'),
  row('2026-12-05', 'classicHand', 'on', 1, 'phone'),
  row('2026-12-05', 'autoLandscapeMobile', 'on', 2, 'phone'),
  row('2026-12-05', 'autoLandscapeMobile', 'off', 2, 'phone'),
  row('2026-12-05', 'forcedMobileLayout', '0', 4, 'phone')
];

describe('settings adoption shares', () => {
  it('counts the values that mean "uses it" over all of the setting\'s rows', () => {
    expect(shares(checkRows)).toEqual({
      classicHand: '70%',
      autoLandscapeMobile: '50%',
      forcedMobileLayout: '9%',
      animatedHeroArt: '-'
    });
    expect(
      periodUsage(checkRows, ADOPTION_FEATURES).get('classicHand')
    ).toEqual({ using: 52, total: 74 });
  });

  it('treats both forced layouts, phone and tablet, as using it', () => {
    const rows = [
      row('2026-12-05', 'forcedMobileLayout', '0', 2),
      row('2026-12-05', 'forcedMobileLayout', '1', 1),
      row('2026-12-05', 'forcedMobileLayout', '2', 1)
    ];
    expect(shares(rows).forcedMobileLayout).toBe('50%');
  });

  it('ignores settings that are not followed', () => {
    const usage = periodUsage(
      [row('2026-12-05', 'soundVolume', '70', 9)],
      ADOPTION_FEATURES
    );
    expect([...usage.values()]).toEqual([
      { using: 0, total: 0 },
      { using: 0, total: 0 },
      { using: 0, total: 0 },
      { using: 0, total: 0 }
    ]);
  });

  it('has no share without snapshots', () => {
    expect(shareOf({ using: 0, total: 0 })).toBeNull();
    expect(formatShare(null)).toBe('-');
  });

  it('filters by device and orientation', () => {
    expect(shares(filterRows(checkRows, 'phone', 'all'))).toEqual({
      classicHand: '75%',
      autoLandscapeMobile: '50%',
      forcedMobileLayout: '0%',
      animatedHeroArt: '-'
    });
    expect(shares(filterRows(checkRows, 'desktop', 'all'))).toEqual({
      classicHand: '70%',
      autoLandscapeMobile: '-',
      forcedMobileLayout: '10%',
      animatedHeroArt: '-'
    });
    expect(filterRows(checkRows, 'all', 'portrait')).toEqual([]);
  });

  it('rounds small shares up to "<1%" instead of 0%', () => {
    expect(formatShare(0)).toBe('0%');
    expect(formatShare(0.004)).toBe('<1%');
    expect(formatShare(0.705)).toBe('71%');
  });
});

describe('settings adoption days', () => {
  it('lists every UTC day of the period, across month ends', () => {
    expect(periodDays('2026-11-29', 7)).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05'
    ]);
    expect(periodDays('2026-12-05', 1)).toEqual(['2026-12-05']);
    expect(periodDays('not a day', 7)).toEqual([]);
  });

  it('gives one point per day, with a gap where a feature has no snapshots', () => {
    const points = dailyPoints(checkRows, ADOPTION_FEATURES, week);

    expect(points).toHaveLength(7);
    expect(points[0]).toMatchObject({
      day: '2026-11-29',
      classicHand: 40,
      classicHand_n: 10,
      autoLandscapeMobile: null,
      autoLandscapeMobile_n: 0
    });
    expect(points[6].classicHand).toBeCloseTo((13 / 14) * 100);
    expect(points[6].autoLandscapeMobile).toBe(50);
    expect(points[6].forcedMobileLayout_n).toBe(14);
  });
});

describe('formatShare', () => {
  it('never rounds a share to "nobody" or "everyone" when it is neither', () => {
    expect(formatShare(null)).toBe('-');
    expect(formatShare(0)).toBe('0%');
    expect(formatShare(0.003)).toBe('<1%');
    expect(formatShare(0.5)).toBe('50%');
    expect(formatShare(0.994)).toBe('99%');
    expect(formatShare(299 / 300)).toBe('>99%');
    expect(formatShare(1)).toBe('100%');
  });
});
