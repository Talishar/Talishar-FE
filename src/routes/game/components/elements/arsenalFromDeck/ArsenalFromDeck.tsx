import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landArsenalFromDeck } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import { ArsenalFromDeck as ArsenalFromDeckAnim } from 'features/game/arsenalFromDeck';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import { useLanguageSelector } from 'hooks/useLanguageSelector';
import { CARD_SQUARES_PATH, getCollectionCardImagePath } from 'utils';
import CardImage from '../cardImage/CardImage';
import CardFlight, { CardFlightHandle } from '../cardFlight/CardFlight';
import {
  Box,
  Cubic,
  Point,
  boxCenter,
  flightKeyframes
} from '../cardFlight/flightPath';
import { getBottomPlayerID } from '../destroyAnimation/useEquipDestroy';
import styles from './ArsenalFromDeck.module.css';

const BOLT_MS = 120;
const FADE_MS = 90;
const FLIGHT_MS = 400;
const FLIP_MS = 200;
const FLIP_DELAY_MS = 100;
const BOLT_LENGTH = 0.3;
const PRELOAD_MS = 360;
const FLIP_TIMING: KeyframeAnimationOptions = {
  duration: FLIP_MS,
  delay: FLIP_DELAY_MS,
  easing: 'linear'
};

type Bolt = { from: Point; to: Point };

type Flight = {
  player: number;
  uniqueId: string;
  cardNumber: string;
  faceUp: boolean;
  deckBox: Box;
  slotBox: Box;
  path: Cubic;
  width: number;
  bolt: Bolt | null;
  backPos: string;
  facePos: string;
};

const toBox = (r: DOMRect): Box => ({
  left: r.left,
  top: r.top,
  width: r.width,
  height: r.height
});

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findVisible = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(hasSize) ??
  null;

const exitPoint = (box: Box, from: Point, to: Point): Point => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return from;
  const k = Math.min(
    box.width / 2 / Math.abs(dx),
    box.height / 2 / Math.abs(dy)
  );
  return { x: from.x + dx * k, y: from.y + dy * k };
};

const bowedCubic = (
  a: Point,
  b: Point,
  mid: Point,
  near: number,
  far: number,
  bow: number
): Cubic => {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len = Math.hypot(vx, vy);
  let nx = len < 1 ? 0 : -vy / len;
  let ny = len < 1 ? 0 : vx / len;
  const cx = mid.x - (a.x + b.x) / 2;
  const cy = mid.y - (a.y + b.y) / 2;
  if (nx * cx + ny * cy < 0) {
    nx = -nx;
    ny = -ny;
  }
  return [
    a,
    { x: a.x + vx * near + nx * bow, y: a.y + vy * near + ny * bow },
    { x: a.x + vx * far + nx * bow, y: a.y + vy * far + ny * bow },
    b
  ];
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

export default function ArsenalFromDeck() {
  const anim = useAppSelector((state: RootState) => state.game.arsenalFromDeck);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const reduced = reducedSetting || osReduced || document.hidden;
  const myTurn = useAnimTurn('arsenalFromDeck');
  return anim && myTurn ? (
    <ArsenalFromDeckRun key={anim.id} anim={anim} reduced={reduced} />
  ) : null;
}

function ArsenalFromDeckRun({
  anim,
  reduced
}: {
  anim: ArsenalFromDeckAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const { getLanguage } = useLanguageSelector();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const svgRef = useRef<SVGSVGElement>(null);
  const flightRefs = useRef<(CardFlightHandle | null)[]>([]);
  const [flights, setFlights] = useState<Flight[] | null>(null);

  const bottomID = useAppSelector((state: RootState) =>
    getBottomPlayerID(state.game.gameInfo.playerID)
  );
  const bottomBack = useAppSelector(
    (state: RootState) => state.game.playerOne.CardBack?.cardNumber
  );
  const topBack = useAppSelector(
    (state: RootState) => state.game.playerTwo.CardBack?.cardNumber
  );

  const land = (uniqueIds: string[]) =>
    dispatch(landArsenalFromDeck({ id: animRef.current.id, uniqueIds }));

  useLayoutEffect(() => {
    const targets = animRef.current.flights;
    if (reducedRef.current) {
      land(targets.map((t) => t.uniqueId));
      return;
    }
    const mid = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const missing: string[] = [];
    const next: Flight[] = [];
    targets.forEach((target) => {
      const { player, uniqueId, cardNumber, boltSource, faceDown } = target;
      const deck = findVisible(
        `[data-anim-anchor="deck"][data-player="${player}"]`
      );
      const slot = findVisible(
        `[data-anim-anchor="arsenal"][data-player="${player}"] [data-deck-landing="${uniqueId}"]`
      );
      if (!deck || !slot) {
        missing.push(uniqueId);
        return;
      }
      const slotImg = slot.querySelector('img');
      const slotBox = toBox(
        (slotImg && hasSize(slotImg) ? slotImg : slot).getBoundingClientRect()
      );
      const deckImg =
        Array.from(deck.querySelectorAll('img')).find(hasSize) ?? null;
      let deckBox: Box;
      if (deckImg) {
        deckBox = toBox(deckImg.getBoundingClientRect());
      } else {
        const c = boxCenter(toBox(deck.getBoundingClientRect()));
        deckBox = {
          left: c.x - slotBox.width / 2,
          top: c.y - slotBox.height / 2,
          width: slotBox.width,
          height: slotBox.height
        };
      }
      const deckCenter = boxCenter(deckBox);
      const slotCenter = boxCenter(slotBox);
      const hero = boltSource
        ? findVisible(`[data-anim-anchor="hero"][data-player="${boltSource}"]`)
        : null;
      let bolt: Bolt | null = null;
      if (hero) {
        const heroBox = toBox(hero.getBoundingClientRect());
        bolt = {
          from: exitPoint(heroBox, boxCenter(heroBox), deckCenter),
          to: deckCenter
        };
      }
      next.push({
        player,
        uniqueId,
        cardNumber,
        faceUp:
          !faceDown &&
          cardNumber !== (player === bottomID ? bottomBack : topBack),
        deckBox,
        slotBox,
        path: bowedCubic(
          deckCenter,
          slotCenter,
          mid,
          0.2,
          0.8,
          0.6 * deckBox.height
        ),
        width: deckBox.width,
        bolt,
        backPos: deckImg ? getComputedStyle(deckImg).objectPosition : '',
        facePos: slotImg ? getComputedStyle(slotImg).objectPosition : ''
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
    const svg = svgRef.current;
    const boltFlights = flights.filter((f) => f.bolt);
    const bolts = boltFlights.map((f) => ({
      bolt: f.bolt as Bolt,
      shafts: Array.from(
        svg?.querySelectorAll(`[data-bolt="${f.uniqueId}"] [data-shaft]`) ?? []
      ),
      head: svg?.querySelector(`[data-bolt="${f.uniqueId}"] [data-head]`)
    }));
    const handles = flights.map((_, i) => flightRefs.current[i]);

    const run = async () => {
      const sources = handles.flatMap((h) =>
        Array.from(h?.outer?.querySelectorAll('img') ?? []).map(
          (img) => img.currentSrc || img.src
        )
      );
      await Promise.all(sources.filter(Boolean).map(preload));
      if (cancelled) return;
      const boltTiming: KeyframeAnimationOptions = {
        duration: BOLT_MS,
        easing: 'cubic-bezier(.4, 0, 1, 1)'
      };
      const fading: Promise<unknown>[] = [];
      if (bolts.length) {
        await Promise.all(
          bolts.flatMap(({ bolt: { from, to }, shafts, head }) => {
            const angle =
              (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
            return [
              ...(head
                ? [
                    play(
                      head,
                      [
                        {
                          opacity: 1,
                          transform: `translate(${from.x}px, ${from.y}px) rotate(${angle}deg)`
                        },
                        {
                          opacity: 1,
                          transform: `translate(${to.x}px, ${to.y}px) rotate(${angle}deg)`
                        }
                      ],
                      boltTiming
                    )
                  ]
                : []),
              ...shafts.map((p) =>
                play(
                  p,
                  [
                    { strokeDashoffset: BOLT_LENGTH },
                    { strokeDashoffset: BOLT_LENGTH - 1 }
                  ],
                  boltTiming
                )
              )
            ];
          })
        );
        if (cancelled) return;
        bolts.forEach(({ shafts, head }) =>
          [...shafts, ...(head ? [head] : [])].forEach((p) =>
            fading.push(
              play(p, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS })
            )
          )
        );
      }
      const moving: Promise<unknown>[] = [...fading];
      flights.forEach((f, i) => {
        const h = handles[i];
        if (h?.outer) {
          moving.push(
            play(h.outer, flightKeyframes(f.path, f.deckBox, f.slotBox), {
              duration: FLIGHT_MS,
              easing: 'cubic-bezier(.5, 0, .3, 1)'
            })
          );
        }
        if (!f.faceUp) return;
        if (h?.inner) {
          moving.push(
            play(
              h.inner,
              [
                { transform: 'rotateY(0deg)' },
                { transform: 'rotateY(180deg)' }
              ],
              FLIP_TIMING
            )
          );
        }
        if (h?.back) {
          moving.push(
            play(
              h.back,
              [
                { opacity: 1 },
                { opacity: 1, offset: 0.5 },
                { opacity: 0, offset: 0.5 },
                { opacity: 0 }
              ],
              FLIP_TIMING
            )
          );
        }
        if (h?.face) {
          moving.push(
            play(
              h.face,
              [
                { opacity: 0 },
                { opacity: 0, offset: 0.5 },
                { opacity: 1, offset: 0.5 },
                { opacity: 1 }
              ],
              FLIP_TIMING
            )
          );
        }
      });
      await Promise.all(moving);
      if (cancelled) return;
      land(flights.map((f) => f.uniqueId));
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
        const isOpponent = f.player !== bottomID;
        const backNumber = f.player === bottomID ? bottomBack : topBack;
        return (
          <CardFlight
            key={f.uniqueId}
            ref={(h) => {
              flightRefs.current[i] = h;
            }}
            box={f.deckBox}
            backObjectPosition={f.backPos || undefined}
            faceObjectPosition={f.facePos || undefined}
            back={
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
            }
            face={
              f.faceUp ? (
                <CardImage
                  src={getCollectionCardImagePath({
                    path: CARD_SQUARES_PATH,
                    locale,
                    cardNumber: f.cardNumber
                  })}
                  isOpponent={isOpponent}
                  eager
                />
              ) : null
            }
          />
        );
      })}
      <svg ref={svgRef} className={styles.svg}>
        {flights.map((f) => {
          if (!f.bolt) return null;
          const { from, to } = f.bolt;
          const shaft = `M${from.x} ${from.y} L${to.x} ${to.y}`;
          const s = 0.16 * f.width;
          return (
            <g key={f.uniqueId} data-bolt={f.uniqueId}>
              <path
                data-shaft
                className={styles.glow}
                d={shaft}
                pathLength={1}
                style={{ strokeWidth: `${0.09 * f.width}px` }}
              />
              <path
                data-shaft
                className={styles.core}
                d={shaft}
                pathLength={1}
                style={{ strokeWidth: `${0.025 * f.width}px` }}
              />
              <g data-head className={styles.head}>
                <path
                  d={`M0 0 L${-s} ${-0.5 * s} L${-0.65 * s} 0 L${-s} ${
                    0.5 * s
                  }Z`}
                  style={{ strokeWidth: `${0.03 * f.width}px` }}
                />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
