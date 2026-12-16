import { useEffect, useRef } from 'react';
import { shallowEqual } from 'react-redux';
import { useAppSelector } from 'app/Hooks';
import { QUERY_STATUS } from 'appConstants';
import { getGameInfo } from 'features/game/GameSlice';
import { getSettingsStatus } from 'features/options/optionsSlice';
import { useMediaQuery } from 'hooks/useMediaQuery';
import {
  findAltArtPath,
  selectCardImagePreferences
} from 'routes/game/components/elements/cardImage/CardImage';
import {
  DISABLE_ANIMATED_HERO_ART_COOKIE,
  heroArtHidden,
  heroArtVideoPlays,
  parseHeroArt
} from 'routes/game/components/elements/heroArt/heroArtCatalog';
import { useCookieString } from 'utils/cookieStore';
import { useReducedMotionSetting } from './accessibility';
import {
  claimHeroArtDay,
  releaseHeroArtDay,
  sendHeroArtMark
} from './heroArtDay';
import { snapshotDevice, snapshotOrientation } from './settingsSnapshot';

const SPECTATOR_PLAYER_ID = 3;

const HeroArtReporter = ({ gameLoaded }: { gameLoaded: boolean }) => {
  const gameInfo = useAppSelector(getGameInfo, shallowEqual);
  const settingsStatus = useAppSelector(getSettingsStatus);
  // "Disable alt arts" is a setting, so wait for the real list as the
  // settings snapshot does.
  const hasSettings = useAppSelector((state) => state.settings.ids.length > 0);
  // The game sends "1" or "", although the type says boolean.
  const isSupporter = useAppSelector(
    (state) => String(state.game.playerOne.isPatron) === '1'
  );
  const cardId = useAppSelector((state) => {
    const hero = state.game.playerOne.Hero;
    return hero && hero.facing !== 'DOWN' ? hero.cardNumber : undefined;
  });
  const bloodDebtImmune = useAppSelector(
    (state) => !!state.game.playerOne.bloodDebtImmune
  );
  const { altArts, altArtsDisabled } = useAppSelector(
    selectCardImagePreferences
  );
  const reduced = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const videoOff = useCookieString(DISABLE_ANIMATED_HERO_ART_COOKIE) === 'true';
  const triedGameRef = useRef<number | null>(null);

  const isPlaying =
    Number(gameInfo.playerID) !== SPECTATOR_PLAYER_ID && !gameInfo.isReplay;

  useEffect(() => {
    if (!gameLoaded || !isPlaying || !isSupporter || !cardId) return;
    if (settingsStatus !== QUERY_STATUS.SUCCESS || !hasSettings) return;
    if (triedGameRef.current === gameInfo.gameID) return;
    triedGameRef.current = gameInfo.gameID;
    const token = altArtsDisabled ? undefined : findAltArtPath(altArts, cardId);
    const animated =
      !heroArtHidden(cardId, bloodDebtImmune) &&
      heroArtVideoPlays(parseHeroArt(cardId, token), {
        reduced,
        osReduced,
        videoOff
      });
    const now = new Date();
    const played = claimHeroArtDay('played', now);
    const withAnimation = animated && claimHeroArtDay('animated', now);
    if (!played && !withAnimation) return;
    sendHeroArtMark({
      p: played,
      a: withAnimation,
      d: snapshotDevice(),
      o: snapshotOrientation()
    }).then((sent) => {
      if (sent) return;
      if (played) releaseHeroArtDay('played', now);
      if (withAnimation) releaseHeroArtDay('animated', now);
    });
  }, [
    gameLoaded,
    isPlaying,
    isSupporter,
    cardId,
    settingsStatus,
    hasSettings,
    gameInfo.gameID,
    altArts,
    altArtsDisabled,
    bloodDebtImmune,
    reduced,
    osReduced,
    videoOff
  ]);

  return null;
};

export default HeroArtReporter;
