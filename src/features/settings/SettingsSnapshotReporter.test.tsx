import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QUERY_STATUS } from 'appConstants';
import InitialGameState from 'features/game/InitialGameState';
import { settingsInitialState } from 'features/options/optionsSlice';
import { waitFor } from '@testing-library/react';
import { renderWithProviders } from 'utils/TestUtils';
import SettingsSnapshotReporter from './SettingsSnapshotReporter';
import {
  claimSnapshotDay,
  releaseSnapshotDay,
  sendSettingsSnapshot
} from './settingsSnapshot';

vi.mock('./settingsSnapshot', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./settingsSnapshot')>();
  return {
    ...actual,
    claimSnapshotDay: vi.fn(() => true),
    releaseSnapshotDay: vi.fn(),
    sendSettingsSnapshot: vi.fn(() => Promise.resolve(true))
  };
});

// The real controller needs the theme and the whole page around it; the
// reporter only needs something that reads values.
vi.mock('./useSettingsController', () => ({
  useSettingsController: () => ({
    isOn: () => true,
    getRadio: () => 0,
    getSlider: () => 1
  })
}));

const renderReporter = (settingNames: string[]) =>
  renderWithProviders(<SettingsSnapshotReporter gameLoaded />, {
    preloadedState: {
      game: {
        ...InitialGameState,
        gameInfo: { ...InitialGameState.gameInfo, gameID: 42, playerID: 1 }
      },
      settings: {
        ...settingsInitialState,
        status: QUERY_STATUS.SUCCESS,
        ids: settingNames,
        entities: Object.fromEntries(
          settingNames.map((name) => [name, { name, value: '1' }])
        )
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any
  });

describe('settings snapshot reporter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends the snapshot once the player settings have arrived', () => {
    renderReporter(['MuteSound', 'HoldPrioritySetting']);
    expect(claimSnapshotDay).toHaveBeenCalledTimes(1);
    expect(sendSettingsSnapshot).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when the settings request came back empty', () => {
    renderReporter([]);
    expect(claimSnapshotDay).not.toHaveBeenCalled();
    expect(sendSettingsSnapshot).not.toHaveBeenCalled();
  });

  it('keeps the day when the snapshot got through', async () => {
    renderReporter(['MuteSound']);
    await waitFor(() => expect(sendSettingsSnapshot).toHaveBeenCalled());
    await Promise.resolve();
    expect(releaseSnapshotDay).not.toHaveBeenCalled();
  });

  it('frees the day when the snapshot did not get through', async () => {
    vi.mocked(sendSettingsSnapshot).mockResolvedValueOnce(false);
    renderReporter(['MuteSound']);
    await waitFor(() => expect(releaseSnapshotDay).toHaveBeenCalledTimes(1));
    expect(vi.mocked(releaseSnapshotDay).mock.calls[0][0]).toBe(
      vi.mocked(claimSnapshotDay).mock.calls[0][0]
    );
  });
});
