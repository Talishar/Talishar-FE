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
  HERO_ART,
  heroArtHidden,
  heroArtVideoPlays,
  parseHeroArt
} from 'routes/game/components/elements/heroArt/heroArtCatalog';
import { useCookieString } from 'utils/cookieStore';
import { useReducedMotionSetting } from './accessibility';
import {
  HeroArtMark,
  claimHeroArtDay,
  claimHeroArtGame,
  releaseHeroArtDay,
  releaseHeroArtGame,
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
    const game = gameInfo.gameGUID || String(gameInfo.gameID);
    if (!claimHeroArtGame(game)) return;
    const now = new Date();
    const claim = (mark: HeroArtMark, wanted = true) =>
      wanted && claimHeroArtDay(mark, now);
    const marks = {
      p: claim('played'),
      a: claim('animated', animated),
      pw: claim('playedWeek'),
      aw: claim('animatedWeek', animated),
      pm: claim('playedMonth'),
      am: claim('animatedMonth', animated)
    };
    const hero = HERO_ART[cardId]?.video ? cardId : undefined;
    if (!Object.values(marks).some(Boolean) && !hero) return;
    sendHeroArtMark({
      ...marks,
      ...(hero ? { h: hero, g: animated } : {}),
      d: snapshotDevice(),
      o: snapshotOrientation()
    }).then((sent) => {
      if (sent) return;
      releaseHeroArtGame(game);
      if (marks.p) releaseHeroArtDay('played', now);
      if (marks.a) releaseHeroArtDay('animated', now);
      if (marks.pw) releaseHeroArtDay('playedWeek', now);
      if (marks.aw) releaseHeroArtDay('animatedWeek', now);
      if (marks.pm) releaseHeroArtDay('playedMonth', now);
      if (marks.am) releaseHeroArtDay('animatedMonth', now);
    });
  }, [
    gameLoaded,
    isPlaying,
    isSupporter,
    cardId,
    settingsStatus,
    hasSettings,
    gameInfo.gameID,
    gameInfo.gameGUID,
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
