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
import { heroVideoCaption, heroVideoSrc, isSameArtAlt } from './heroVideos';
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
      !!player.bloodDebtImmune && cardId === 'levia_shadowborn_abomination'
    );
  });
  const { altArts, opponentAltArts, altArtsDisabled } = useAppSelector(
    selectCardImagePreferences
  );
  const { isSupporter } = useSupporterStatus();
  const reduced = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');

  const altPath =
    cardId && !altArtsDisabled
      ? findAltArtPath(isPlayer ? altArts : opponentAltArts, cardId)
      : undefined;
  const hasAltArt = !!altPath && !isSameArtAlt(altPath);
  const caption = cardId ? heroVideoCaption(cardId) : undefined;
  const on =
    !!caption &&
    isSupporter &&
    !hasAltArt &&
    !tapped &&
    !leviaAbility &&
    !reduced &&
    !osReduced;

  return on && cardId && caption ? (
    <Video
      key={cardId}
      cardId={cardId}
      name={caption.name}
      type={caption.type}
    />
  ) : null;
}

function Video({
  cardId,
  name,
  type
}: {
  cardId: string;
  name: string;
  type: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = true;
  }, []);

  return (
    <div
      className={classNames(styles.fullArt, { [styles.visible]: playing })}
      aria-hidden
    >
      <video
        ref={videoRef}
        src={heroVideoSrc(cardId)}
        className={styles.video}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        onPlaying={() => setPlaying(true)}
      />
      <div className={styles.caption}>
        <b>{name}</b>
        <i />
        <span>{type}</span>
      </div>
    </div>
  );
}
