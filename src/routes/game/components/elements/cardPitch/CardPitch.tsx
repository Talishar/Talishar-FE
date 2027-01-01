import React, { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landCardPitch } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import {
  CardPitch as CardPitchAnim,
  CardPitchFlight,
  cardPitchFaceDown
} from 'features/game/cardPitch';
import {
  CardPitchSource,
  EarlyPitch,
  getCardPitchSource,
  getEarlyPitch,
  useEarlyPitches
} from 'features/game/cardPitchSources';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import { useLanguageSelector } from 'hooks/useLanguageSelector';
import { CARD_SQUARES_PATH, getCollectionCardImagePath } from 'utils';
import CardImage from '../cardImage/CardImage';
import CardFlight, { CardFlightHandle } from '../cardFlight/CardFlight';
import { Box } from '../cardFlight/flightPath';
import { getBottomPlayerID } from '../destroyAnimation/useEquipDestroy';
import styles from './CardPitch.module.css';

const FLIGHT_MS = 420;
const FLIP_MS = 220;
const FLIP_DELAY_MS = 90;
const STEPS = 18;
const ARRIVE_AT = 0.85;
const TIP_DEG = 52;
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
  tip: number;
  source: CardPitchSource | null;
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

const poseOfSource = (s: CardPitchSource): Pose => {
  const side = Math.min(s.w, s.h);
  const up = (s.h - side) / 2;
  const turn = (s.r * Math.PI) / 180;
  return {
    x: s.x + Math.sin(turn) * up,
    y: s.y - Math.cos(turn) * up,
    w: side,
    h: side,
    r: s.r
  };
};

const boxOf = (p: Pose): Box => ({
  left: p.x - p.w / 2,
  top: p.y - p.h / 2,
  width: p.w,
  height: p.h
});

const transformOf = (p: Pose, tip: number, to: { w: number }) =>
  `translate(${p.x - p.w / 2}px, ${p.y - p.h / 2}px) perspective(${
    4 * to.w
  }px) rotateX(${tip}deg) rotate(${p.r}deg)`;

const framesOf = (
  f: Pick<Flight, 'from' | 'to' | 'tip'> & { fade?: boolean }
): Keyframe[] => {
  const frames: Keyframe[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const u = 1 - (1 - Math.min(1, t / ARRIVE_AT)) ** 2.2;
    const mix = (a: number, b: number) => a + (b - a) * u;
    const pose: Pose = {
      x: mix(f.from.x, f.to.x),
      y: mix(f.from.y, f.to.y),
      w: mix(f.from.w, f.to.w),
      h: mix(f.from.h, f.to.h),
      r: mix(f.from.r, f.to.r)
    };
    const frame: Keyframe = {
      offset: t,
      width: `${pose.w}px`,
      height: `${pose.h}px`,
      transform: transformOf(pose, f.tip * Math.sin(Math.PI * t ** 0.6), f.to)
    };
    if (f.fade)
      frame.opacity =
        t <= FADE_FROM ? 1 : 1 - (t - FADE_FROM) / (1 - FADE_FROM);
    frames.push(frame);
  }
  return frames;
};

// Where a flight lands: its own card in the pitch zone. When that card isn't
// drawn (a pitch zone shows only its newest few cards), the flight tucks into
// the pitch pile instead, fading out over its front card.
const findLanding = (
  target: CardPitchFlight
): { el: HTMLElement | null; tuck: boolean } => {
  const uid = target.targetUID !== '-' ? quote(target.targetUID) : null;
  const card = uid ? findVisible(`[data-pitch-uid="${uid}"]`) : null;
  if (card) return { el: card, tuck: false };
  return {
    el: findVisible(
      `[data-anim-anchor="pitch"][data-player="${target.player}"]`
    ),
    tuck: true
  };
};

const hidePicture = (source: HTMLElement) => {
  const picture = source.querySelector('img');
  if (picture) picture.style.visibility = 'hidden';
};
const GLOW_FADE: Keyframe[] = [
  { opacity: 1 },
  { opacity: 1, offset: 0.35 },
  { opacity: 0 }
];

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

export default function CardPitch() {
  const anim = useAppSelector((state: RootState) => state.game.cardPitch);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const myTurn = useAnimTurn('cardPitch');
  const early = useEarlyPitches();
  const reduced = reducedSetting || osReduced || document.hidden;
  return createPortal(
    <>
      {!reduced && (
        <>
          <PitchPreload />
          {early.map((e, i) => (
            <EarlyPitchRun key={e.uid} pitch={e} depth={early.length - 1 - i} />
          ))}
        </>
      )}
      {anim && myTurn && (
        <CardPitchRun key={anim.id} anim={anim} reduced={reduced} />
      )}
    </>,
    document.body
  );
}

const SourceCard = forwardRef<HTMLDivElement, { source: CardPitchSource }>(
  ({ source }, ref) => (
    <div ref={ref} className={styles.source}>
      <img src={source.src} alt="" style={{ borderRadius: source.radius }} />
      <div style={{ borderRadius: source.radius, boxShadow: source.glow }} />
    </div>
  )
);
SourceCard.displayName = 'SourceCard';

function PitchPreload() {
  const { getLanguage } = useLanguageSelector();
  const hand = useAppSelector((state: RootState) =>
    state.game.turnPhase?.turnPhase === 'P' && state.game.playerOne.PitchCost
      ? state.game.playerOne.Hand
      : undefined
  );
  if (!hand) return null;
  return (
    <div hidden>
      {hand.map((card, i) => (
        <CardImage
          key={`${card.cardNumber}-${i}`}
          src={getCollectionCardImagePath({
            path: CARD_SQUARES_PATH,
            locale: getLanguage(),
            cardNumber: card.cardNumber
          })}
          eager
        />
      ))}
    </div>
  );
}

function EarlyPitchRun({ pitch, depth }: { pitch: EarlyPitch; depth: number }) {
  const { getLanguage } = useLanguageSelector();
  const flightRef = useRef<CardFlightHandle | null>(null);
  const sourceRef = useRef<HTMLDivElement | null>(null);
  const from = poseOfSource(pitch.source);

  useLayoutEffect(() => {
    const outer = flightRef.current?.outer;
    const source = sourceRef.current;
    if (!outer || !source) return;
    const timing: KeyframeAnimationOptions = {
      duration: FLIGHT_MS,
      fill: 'both'
    };
    const face = flightRef.current?.back?.querySelector('img');
    const running = [
      outer.animate(
        framesOf({ from, to: { ...pitch.to, r: 0 }, tip: TIP_DEG }),
        timing
      ),
      source.children[1].animate(GLOW_FADE, timing)
    ];
    if (face?.complete && face.naturalWidth) hidePicture(source);
    else
      face?.addEventListener('load', () => hidePicture(source), { once: true });
    running[0].finished.then(pitch.finish, () => undefined);
    return () => running.forEach((a) => a.cancel());
  }, []);

  return (
    <div
      className={`${styles.layer} ${styles.stacked}`}
      style={{ transform: `translateY(${-depth * pitch.to.step}px)` }}
      aria-hidden
    >
      <CardFlight
        ref={flightRef}
        box={boxOf(from)}
        backObjectPosition={pitch.to.pos || undefined}
        back={
          <CardImage
            src={getCollectionCardImagePath({
              path: CARD_SQUARES_PATH,
              locale: getLanguage(),
              cardNumber: pitch.cardNumber
            })}
            eager
          />
        }
        face={null}
      >
        <SourceCard ref={sourceRef} source={pitch.source} />
      </CardFlight>
    </div>
  );
}

function CardPitchRun({
  anim,
  reduced
}: {
  anim: CardPitchAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const { getLanguage } = useLanguageSelector();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const flightRefs = useRef<(CardFlightHandle | null)[]>([]);
  const sourceRefs = useRef<(HTMLDivElement | null)[]>([]);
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
    dispatch(landCardPitch({ id: animRef.current.id, keys }));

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
      const early = getEarlyPitch(target.ref);
      if (early) {
        early.done.then(() => land([target.key]));
        return;
      }
      const { el: landingEl, tuck } = findLanding(target);
      if (!landingEl) {
        missing.push(target.key);
        return;
      }
      const landingImg =
        Array.from(landingEl.querySelectorAll('img')).find(hasSize) ?? null;
      const source = getCardPitchSource(target.key);
      const to = poseOfRect(
        (
          landingImg ??
          Array.from(landingEl.querySelectorAll<HTMLElement>('*')).find(
            hasSize
          ) ??
          landingEl
        ).getBoundingClientRect()
      );
      let from: Pose;
      if (source) {
        from = poseOfSource(source);
      } else {
        // No measured source (zone hidden in this layout): enter from the
        // owner's edge of the screen.
        from = {
          x: window.innerWidth / 2,
          y:
            target.owner === bottomID
              ? window.innerHeight + to.h / 2
              : -to.h / 2,
          w: to.w,
          h: to.h,
          r: 0
        };
      }
      next.push({
        key: target.key,
        cardNumber: target.cardNumber,
        owner: target.owner,
        faceDown: target.zone === 'DECK' && cardPitchFaceDown(target, viewerID),
        fade: tuck,
        from,
        to,
        tip: target.owner === bottomID ? TIP_DEG : -TIP_DEG,
        source:
          source?.src &&
          target.zone === 'HAND' &&
          !cardPitchFaceDown(target, viewerID)
            ? source
            : null,
        faceSrc:
          (!tuck && landingImg?.currentSrc) ||
          getCollectionCardImagePath({
            path: CARD_SQUARES_PATH,
            locale,
            cardNumber: target.cardNumber
          }),
        facePos:
          landingImg && !tuck
            ? getComputedStyle(landingImg).objectPosition
            : '',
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
    flights.forEach((f, i) => {
      const outer = handles[i]?.outer;
      if (outer) outer.style.transform = transformOf(f.from, 0, f.to);
    });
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
              duration: FLIGHT_MS
            })
          );
        const source = sourceRefs.current[i];
        if (source) {
          hidePicture(source);
          moving.push(
            play(source.children[1], GLOW_FADE, { duration: FLIGHT_MS })
          );
        }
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
          >
            {f.source && (
              <SourceCard
                ref={(el) => {
                  sourceRefs.current[i] = el;
                }}
                source={f.source}
              />
            )}
          </CardFlight>
        );
      })}
    </div>
  );
}
