import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import { useCookieString } from 'utils/cookieStore';
import {
  findAltArtPath,
  selectCardImagePreferences
} from '../cardImage/CardImage';
import {
  DISABLE_ANIMATED_HERO_ART_COOKIE,
  HERO_ART,
  heroArtFallback,
  heroArtImage,
  heroCardVideoSrc,
  heroVideoSrc,
  isMarvelFullArt,
  parseHeroArt
} from './heroArtCatalog';
import styles from './HeroArt.module.css';

export default function HeroArt({ isPlayer }: { isPlayer?: boolean }) {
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
  const reduced = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const videoOff = useCookieString(DISABLE_ANIMATED_HERO_ART_COOKIE) === 'true';

  const token =
    cardId && !altArtsDisabled
      ? findAltArtPath(isPlayer ? altArts : opponentAltArts, cardId)
      : undefined;
  const pick = cardId ? parseHeroArt(cardId, token) : undefined;
  const entry = cardId ? HERO_ART[cardId] : undefined;

  if (!cardId || !pick || !entry || leviaAbility) return null;

  const playVideo =
    (pick.kind === 'animated' || pick.kind === 'animatedcard') &&
    !reduced &&
    !osReduced &&
    !videoOff;

  if (pick.kind === 'animatedcard') {
    return playVideo ? (
      <HeroCardVideo
        key={cardId + token}
        src={heroCardVideoSrc(cardId)}
        tapped={tapped}
      />
    ) : null;
  }

  return (
    <Art
      key={cardId + token}
      image={heroArtImage(cardId, pick)}
      fallback={heroArtFallback(cardId, pick)}
      video={playVideo ? heroVideoSrc(cardId) : undefined}
      marvel={isMarvelFullArt(pick)}
      caption={pick.kind === 'framed' ? undefined : entry}
      tapped={tapped}
    />
  );
}

function Art({
  image,
  fallback,
  video,
  marvel,
  caption,
  tapped
}: {
  image: string;
  fallback?: string;
  video?: string;
  marvel?: boolean;
  caption?: { name: string; type: string };
  tapped?: boolean;
}) {
  const [src, setSrc] = useState(image);
  const [failed, setFailed] = useState(false);
  if (failed && !video) return null;

  return (
    <div
      className={classNames(styles.heroArt, { [styles.tapped]: tapped })}
      aria-hidden
    >
      {!failed && (
        <img
          src={src}
          alt=""
          className={classNames(styles.image, { [styles.marvel]: marvel })}
          draggable={false}
          onError={() =>
            fallback && src !== fallback ? setSrc(fallback) : setFailed(true)
          }
        />
      )}
      {video && <Video src={video} />}
      {caption && (
        <div className={styles.caption}>
          <b>{caption.name}</b>
          <i />
          <span>{caption.type}</span>
        </div>
      )}
    </div>
  );
}

export function HeroCardVideo({
  src,
  tapped
}: {
  src: string;
  tapped?: boolean;
}) {
  return (
    <div
      className={classNames(styles.heroArt, { [styles.tapped]: tapped })}
      aria-hidden
    >
      <Video src={src} inCard />
    </div>
  );
}

function Video({ src, inCard }: { src: string; inCard?: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = true;
  }, []);

  return (
    <video
      ref={videoRef}
      src={src}
      className={classNames(inCard ? styles.cardVideo : styles.video, {
        [styles.visible]: playing
      })}
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      onPlaying={() => setPlaying(true)}
    />
  );
}
