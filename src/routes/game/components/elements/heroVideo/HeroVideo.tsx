import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import useSupporterStatus from 'hooks/useSupporterStatus';
import { useMediaQuery } from 'hooks/useMediaQuery';
import {
  findAltArtPath,
  selectCardImagePreferences
} from '../cardImage/CardImage';
import { heroVideoFile, heroVideoSrc } from './heroVideos';
import styles from './HeroVideo.module.css';

export default function HeroVideo({ isPlayer }: { isPlayer?: boolean }) {
  const cardId = useAppSelector((state: RootState) => {
    const hero = (isPlayer ? state.game.playerOne : state.game.playerTwo).Hero;
    return hero && hero.facing !== 'DOWN' ? hero.cardNumber : undefined;
  });
  const tapped = useAppSelector(
    (state: RootState) =>
      !!(isPlayer ? state.game.playerOne : state.game.playerTwo).Hero?.tapped
  );
  const leviaAbility = useAppSelector((state: RootState) => {
    const player = isPlayer ? state.game.playerOne : state.game.playerTwo;
    return (
      !!player.bloodDebtImmune &&
      (cardId === 'levia_shadowborn_abomination' || cardId === 'levia')
    );
  });
  const { altArts, opponentAltArts, altArtsDisabled } = useAppSelector(
    selectCardImagePreferences
  );
  const { isSupporter } = useSupporterStatus();
  const reduced = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');

  const file = cardId ? heroVideoFile(cardId) : undefined;
  const hasAltArt =
    !!cardId &&
    !altArtsDisabled &&
    !!findAltArtPath(isPlayer ? altArts : opponentAltArts, cardId);
  const on =
    !!file &&
    isSupporter &&
    !hasAltArt &&
    !tapped &&
    !leviaAbility &&
    !reduced &&
    !osReduced;

  return on && file ? <Video key={file} file={file} /> : null;
}

function Video({ file }: { file: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = true;
  }, []);

  return (
    <video
      ref={videoRef}
      src={heroVideoSrc(file)}
      className={classNames(styles.video, { [styles.visible]: playing })}
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      aria-hidden
      onPlaying={() => setPlaying(true)}
    />
  );
}
