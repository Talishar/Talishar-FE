import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landCardPlay } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import {
  CardPlay as CardPlayAnim,
  CardPlayFlight,
  cardPlayFaceDown
} from 'features/game/cardPlay';
import {
  CardPlaySource,
  getCardPlaySource
} from 'features/game/cardPlaySources';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import { useLanguageSelector } from 'hooks/useLanguageSelector';
import { CARD_SQUARES_PATH, getCollectionCardImagePath } from 'utils';
import CardImage from '../cardImage/CardImage';
import CardFlight, { CardFlightHandle } from '../cardFlight/CardFlight';
import { Box, Cubic, Point, cubicPoint } from '../cardFlight/flightPath';
import { getBottomPlayerID } from '../destroyAnimation/useEquipDestroy';
import styles from './CardPlay.module.css';

const FLIGHT_MS = 420;
const FLIGHT_EASE = 'cubic-bezier(.45, 0, .2, 1)';
const FLIP_MS = 220;
const FLIP_DELAY_MS = 90;
const STEPS = 18;
const LIFT = 0.12;
const BOW = 0.12;
// Flights with nothing on the stack to land on (the layer already resolved)
// head for the middle of the screen and fade out there.
const FADE_GROW = 1.3;
const FADE_FROM = 0.55;
const PRELOAD_MS = 250;

type Pose = { x: number; y: number; w: number; h: number; r: number };

type Flight = {
  key: string;
  cardNumber: string;
  owner: number;
  faceDown: boolean;
  fade: boolean;
  from: Pose;
  to: Pose;
  path: Cubic;
  faceSrc: string;
  facePos: string;
  backPos: string;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findVisible = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(hasSize) ??
  null;

const quote = (s: string) => s.replace(/["\\]/g, '\\$&');

const poseOfRect = (r: DOMRect): Pose => ({
  x: r.left + r.width / 2,
  y: r.top + r.height / 2,
  w: r.width,
  h: r.height,
  r: 0
});

const poseOfSource = (s: CardPlaySource): Pose => ({
  x: s.x,
  y: s.y,
  w: s.w,
  h: s.h,
  r: s.r
});

const boxOf = (p: Pose): Box => ({
  left: p.x - p.w / 2,
  top: p.y - p.h / 2,
  width: p.w,
  height: p.h
});

// A gentle arc from a to b, bowed away from the screen's middle.
const arc = (a: Point, b: Point): Cubic => {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len = Math.hypot(vx, vy);
  let nx = len < 1 ? 0 : -vy / len;
  let ny = len < 1 ? 0 : vx / len;
  const mx = window.innerWidth / 2 - (a.x + b.x) / 2;
  const my = window.innerHeight / 2 - (a.y + b.y) / 2;
  if (nx * mx + ny * my > 0) {
    nx = -nx;
    ny = -ny;
  }
  const bow = BOW * len;
  return [
    a,
    { x: a.x + vx * 0.25 + nx * bow, y: a.y + vy * 0.25 + ny * bow },
    { x: a.x + vx * 0.75 + nx * bow, y: a.y + vy * 0.75 + ny * bow },
    b
  ];
};

const framesOf = (f: Flight): Keyframe[] => {
  const frames: Keyframe[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const p = cubicPoint(f.path, t);
    const w = f.from.w + (f.to.w - f.from.w) * t;
    const h = f.from.h + (f.to.h - f.from.h) * t;
    const r = f.from.r + (f.to.r - f.from.r) * t;
    const s = 1 + LIFT * Math.sin(Math.PI * t);
    const frame: Keyframe = {
      offset: t,
      width: `${w}px`,
      height: `${h}px`,
      transform: `translate(${p.x - w / 2}px, ${
        p.y - h / 2
      }px) rotate(${r}deg) scale(${s})`
    };
    if (f.fade)
      frame.opacity =
        t <= FADE_FROM ? 1 : 1 - (t - FADE_FROM) / (1 - FADE_FROM);
    frames.push(frame);
  }
  return frames;
};

// Where a flight lands: its own card on the stack or in the pitch zone. When
// that card isn't drawn (a pitch zone shows only its newest few cards), the
// flight tucks into the pitch pile instead, fading out over its front card.
const findLanding = (
  target: CardPlayFlight
): { el: HTMLElement | null; tuck: boolean } => {
  const uid = target.targetUID !== '-' ? quote(target.targetUID) : null;
  if (target.dest === 'STACK')
    return {
      el: uid ? findVisible(`[data-layer-uids~="${uid}"]`) : null,
      tuck: false
    };
  const card = uid ? findVisible(`[data-pitch-uid="${uid}"]`) : null;
  if (card) return { el: card, tuck: false };
  return {
    el: findVisible(
      `[data-anim-anchor="pitch"][data-player="${target.player}"]`
    ),
    tuck: true
  };
};

const preload = (src: string) =>
  Promise.race([
    new Promise<boolean>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    }),
    new Promise<boolean>((resolve) =>
      setTimeout(() => resolve(true), PRELOAD_MS)
    )
  ]);

export default function CardPlay() {
  const anim = useAppSelector((state: RootState) => state.game.cardPlay);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const myTurn = useAnimTurn('cardPlay');
  return anim && myTurn ? (
    <CardPlayRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced || document.hidden}
    />
  ) : null;
}

function CardPlayRun({
  anim,
  reduced
}: {
  anim: CardPlayAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const { getLanguage } = useLanguageSelector();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const flightRefs = useRef<(CardFlightHandle | null)[]>([]);
  const [flights, setFlights] = useState<Flight[] | null>(null);

  const viewerID = useAppSelector(
    (state: RootState) => state.game.gameInfo.playerID
  );
  const bottomID = getBottomPlayerID(viewerID);
  const bottomBack = useAppSelector(
    (state: RootState) => state.game.playerOne.CardBack?.cardNumber
  );
  const topBack = useAppSelector(
    (state: RootState) => state.game.playerTwo.CardBack?.cardNumber
  );

  const land = (keys: string[]) =>
    dispatch(landCardPlay({ id: animRef.current.id, keys }));

  useLayoutEffect(() => {
    const targets = animRef.current.flights;
    if (reducedRef.current) {
      land(targets.map((t) => t.key));
      return;
    }
    const locale = getLanguage();
    const missing: string[] = [];
    const next: Flight[] = [];
    targets.forEach((target) => {
      const { el: landingEl, tuck } = findLanding(target);
      const layerImg = landingEl
        ? Array.from(landingEl.querySelectorAll('img')).find(hasSize) ?? null
        : null;
      const layerEl =
        layerImg ??
        (landingEl
          ? Array.from(landingEl.querySelectorAll<HTMLElement>('*')).find(
              hasSize
            ) ?? landingEl
          : null);
      const source = getCardPlaySource(target.key);
      const landing = layerEl
        ? poseOfRect(layerEl.getBoundingClientRect())
        : null;
      let from: Pose;
      if (source) {
        from = poseOfSource(source);
      } else {
        // No measured source (zone hidden in this layout): enter from the
        // owner's edge of the screen.
        const w = landing?.w ?? Math.min(120, window.innerWidth * 0.1);
        const h = landing?.h ?? w * 1.4;
        from = {
          x: window.innerWidth / 2,
          y: target.owner === bottomID ? window.innerHeight + h / 2 : -h / 2,
          w,
          h,
          r: 0
        };
      }
      const to: Pose = landing ?? {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        w: from.w * FADE_GROW,
        h: from.h * FADE_GROW,
        r: 0
      };
      if (!source && !landing) {
        missing.push(target.key);
        return;
      }
      next.push({
        key: target.key,
        cardNumber: target.cardNumber,
        owner: target.owner,
        faceDown: cardPlayFaceDown(target, viewerID),
        fade: !landing || tuck,
        from,
        to,
        path: arc(from, to),
        faceSrc:
          (!tuck && layerImg?.currentSrc) ||
          getCollectionCardImagePath({
            path: CARD_SQUARES_PATH,
            locale,
            cardNumber: target.cardNumber
          }),
        facePos:
          layerImg && !tuck ? getComputedStyle(layerImg).objectPosition : '',
        backPos: ''
      });
    });
    if (missing.length) land(missing);
    setFlights(next);
  }, []);

  useLayoutEffect(() => {
    if (!flights || flights.length === 0) return;
    let cancelled = false;
    const running: Animation[] = [];
    const play = (
      el: Element,
      frames: Keyframe[],
      options: KeyframeAnimationOptions
    ) => {
      const a = el.animate(frames, { fill: 'both', ...options });
      running.push(a);
      return a.finished.catch(() => undefined);
    };
    const handles = flights.map((_, i) => flightRefs.current[i]);
    const flipTiming: KeyframeAnimationOptions = {
      duration: FLIP_MS,
      delay: FLIP_DELAY_MS,
      easing: 'linear'
    };

    const run = async () => {
      await Promise.all(flights.map((f) => preload(f.faceSrc)));
      if (cancelled) return;
      const moving: Promise<unknown>[] = [];
      flights.forEach((f, i) => {
        const h = handles[i];
        if (h?.outer)
          moving.push(
            play(h.outer, framesOf(f), {
              duration: FLIGHT_MS,
              easing: FLIGHT_EASE
            })
          );
        if (!f.faceDown) return;
        if (h?.inner)
          moving.push(
            play(
              h.inner,
              [
                { transform: 'rotateY(0deg)' },
                { transform: 'rotateY(180deg)' }
              ],
              flipTiming
            )
          );
        if (h?.back)
          moving.push(
            play(
              h.back,
              [
                { opacity: 1 },
                { opacity: 1, offset: 0.5 },
                { opacity: 0, offset: 0.5 },
                { opacity: 0 }
              ],
              flipTiming
            )
          );
        if (h?.face)
          moving.push(
            play(
              h.face,
              [
                { opacity: 0 },
                { opacity: 0, offset: 0.5 },
                { opacity: 1, offset: 0.5 },
                { opacity: 1 }
              ],
              flipTiming
            )
          );
      });
      await Promise.all(moving);
      if (cancelled) return;
      land(flights.map((f) => f.key));
    };
    run();

    return () => {
      cancelled = true;
      running.forEach((a) => a.cancel());
    };
  }, [flights]);

  if (!flights || flights.length === 0) return null;
  const locale = getLanguage();
  return (
    <div className={styles.layer} aria-hidden>
      {flights.map((f, i) => {
        const isOpponent = f.owner !== bottomID;
        const faceImage = (
          <CardImage src={f.faceSrc} isOpponent={isOpponent} eager />
        );
        const backNumber = f.owner === bottomID ? bottomBack : topBack;
        // CardFlight shows its `back` slot until flipped, so a card the
        // viewer could already see rides in that slot face up.
        const back = f.faceDown ? (
          backNumber ? (
            <CardImage
              src={getCollectionCardImagePath({
                path: CARD_SQUARES_PATH,
                locale,
                cardNumber: backNumber
              })}
              isOpponent={isOpponent}
              eager
            />
          ) : null
        ) : (
          faceImage
        );
        return (
          <CardFlight
            key={f.key}
            ref={(h) => {
              flightRefs.current[i] = h;
            }}
            box={boxOf(f.from)}
            backObjectPosition={
              (f.faceDown ? f.backPos : f.facePos) || undefined
            }
            faceObjectPosition={f.facePos || undefined}
            back={back}
            face={f.faceDown ? faceImage : null}
          />
        );
      })}
    </div>
  );
}
