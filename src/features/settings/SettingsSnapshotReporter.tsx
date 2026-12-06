import { useEffect, useRef } from 'react';
import { shallowEqual } from 'react-redux';
import { useAppSelector } from 'app/Hooks';
import { QUERY_STATUS } from 'appConstants';
import { getGameInfo } from 'features/game/GameSlice';
import { getSettingsStatus } from 'features/options/optionsSlice';
import { useCanUseManualMode } from 'hooks/useManualMode';
import { useWindowWidth } from 'hooks/useWindowDimensions';
import {
  buildSettingsSnapshot,
  claimSnapshotDay,
  releaseSnapshotDay,
  sendSettingsSnapshot
} from './settingsSnapshot';
import { useSettingsController } from './useSettingsController';

const SPECTATOR_PLAYER_ID = 3;

/**
 * Sends the daily settings snapshot once this game and the player's settings
 * have loaded. Spectators and replays send nothing: only players who play
 * today are counted.
 */
const SettingsSnapshotReporter = ({ gameLoaded }: { gameLoaded: boolean }) => {
  const gameInfo = useAppSelector(getGameInfo, shallowEqual);
  const settingsStatus = useAppSelector(getSettingsStatus);
  // A failed settings request still ends as SUCCESS with an empty list, and a
  // real answer always lists every setting, so wait until some arrived.
  const hasSettings = useAppSelector((state) => state.settings.ids.length > 0);
  const controller = useSettingsController(gameInfo);
  const canUseManualMode = useCanUseManualMode();
  const windowWidth = useWindowWidth();
  const triedGameRef = useRef<number | null>(null);

  const isPlaying =
    Number(gameInfo.playerID) !== SPECTATOR_PLAYER_ID && !gameInfo.isReplay;

  useEffect(() => {
    if (!gameLoaded || !isPlaying) return;
    if (settingsStatus !== QUERY_STATUS.SUCCESS || !hasSettings) return;
    if (triedGameRef.current === gameInfo.gameID) return;
    triedGameRef.current = gameInfo.gameID;
    const now = new Date();
    if (!claimSnapshotDay(now)) return;
    const snapshot = buildSettingsSnapshot(
      {
        surface: 'game',
        isSpectator: false,
        canUseManualMode,
        isMobile: windowWidth < 768
      },
      controller
    );
    sendSettingsSnapshot(snapshot).then((sent) => {
      if (!sent) releaseSnapshotDay(now);
    });
  }, [
    gameLoaded,
    isPlaying,
    settingsStatus,
    hasSettings,
    gameInfo.gameID,
    canUseManualMode,
    windowWidth,
    controller
  ]);

  return null;
};

export default SettingsSnapshotReporter;
