import { FORCED_LAYOUT } from 'routes/game/play/forcedLayout/forcedLayout';

// The features the moderator Settings tab follows (anonymous Adoption stats).
// The browser snapshot sends only these settings, so add a new feature here on
// the day it ships: days before its entry exists are not counted.

export interface AdoptionFeature {
  /** Setting key, as in settingsRegistry.ts and the snapshot. */
  key: string;
  /** Stored values that mean the player uses the feature. */
  using: string[];
  labelKey: string;
}

export const ADOPTION_FEATURES: AdoptionFeature[] = [
  {
    // "Classic hand" off is the new fanned hand.
    key: 'classicHand',
    using: ['off'],
    labelKey: 'MOD_PAGE.SETTINGS_FEATURE_FANNED_HAND'
  },
  {
    key: 'autoLandscapeMobile',
    using: ['on'],
    labelKey: 'MOD_PAGE.SETTINGS_FEATURE_AUTO_LANDSCAPE'
  },
  {
    key: 'forcedMobileLayout',
    using: [String(FORCED_LAYOUT.PHONE), String(FORCED_LAYOUT.TABLET)],
    labelKey: 'MOD_PAGE.SETTINGS_FEATURE_FORCED_LAYOUT'
  }
];

export const ADOPTION_FEATURE_KEYS = ADOPTION_FEATURES.map(
  (feature) => feature.key
);
