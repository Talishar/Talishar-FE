import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landVyleCards } from 'features/game/GameSlice';
import { VyleAnimation } from 'features/game/vyleAnimation';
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
import styles from './VyleBolts.module.css';

const BOLT_MS = 120;
const FADE_MS = 90;
const SPARK_MS = 240;
const FLIGHT_MS = 400;
const FLIP_MS = 200;
const FLIP_DELAY_MS = 100;
const BOLT_LENGTH = 0.3;
const SPARKS = [15, 75, 135, 195, 255, 315].map((deg) => {
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
});
const PRELOAD_MS = 360;
const FLIP_TIMING: KeyframeAnimationOptions = {
  duration: FLIP_MS,
  delay: FLIP_DELAY_MS,
  easing: 'linear'
};

type Flight = {
  player: number;
  cardNumber: string;
  deckBox: Box;
  slotBox: Box;
  bolt: string;
  impact: Point;
  path: Cubic;
  width: number;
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

export default function VyleBolts() {
  const anim = useAppSelector((state: RootState) => state.game.vyleAnimation);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const reduced = reducedSetting || osReduced;
  return anim ? <VyleRun key={anim.id} anim={anim} reduced={reduced} /> : null;
}

function VyleRun({ anim, reduced }: { anim: VyleAnimation; reduced: boolean }) {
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
    (state: RootState) => state.game.playerOne.DeckBack?.cardNumber
  );
  const topBack = useAppSelector(
    (state: RootState) => state.game.playerTwo.DeckBack?.cardNumber
  );

  const land = (players: number[]) =>
    dispatch(landVyleCards({ id: animRef.current.id, players }));

  useLayoutEffect(() => {
    const { source, targets } = animRef.current;
    const all = targets.map((t) => t.player);
    if (reducedRef.current) {
      land(all);
      return;
    }
    const hero = findVisible(
      `[data-anim-anchor="hero"][data-player="${source}"]`
    );
    if (!hero) {
      land(all);
      return;
    }
    const heroBox = toBox(hero.getBoundingClientRect());
    const heroCenter = boxCenter(heroBox);
    const mid = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const missing: number[] = [];
    const next: Flight[] = [];
    targets.forEach(({ player, cardNumber }) => {
      const deck = findVisible(
        `[data-anim-anchor="deck"][data-player="${player}"]`
      );
      const slot = findVisible(
        `[data-anim-anchor="arsenal"][data-player="${player}"] [data-vyle-landing]`
      );
      if (!deck || !slot) {
        missing.push(player);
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
      const a = exitPoint(heroBox, heroCenter, deckCenter);
      next.push({
        player,
        cardNumber,
        deckBox,
        slotBox,
        bolt: `M${a.x} ${a.y} L${deckCenter.x} ${deckCenter.y}`,
        impact: deckCenter,
        path: bowedCubic(
          deckCenter,
          slotCenter,
          mid,
          0.2,
          0.8,
          0.6 * deckBox.height
        ),
        width: deckBox.width,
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
    const bolts = Array.from(svg?.querySelectorAll('path') ?? []);
    const rings = Array.from(svg?.querySelectorAll('circle') ?? []);
    const sparks = Array.from(svg?.querySelectorAll('line') ?? []);
    const handles = flights.map((_, i) => flightRefs.current[i]);

    const run = async () => {
      const sources = handles.flatMap((h) =>
        Array.from(h?.outer?.querySelectorAll('img') ?? []).map(
          (img) => img.currentSrc || img.src
        )
      );
      await Promise.all(sources.filter(Boolean).map(preload));
      if (cancelled) return;
      await Promise.all(
        bolts.map((p) =>
          play(
            p,
            [
              { strokeDashoffset: BOLT_LENGTH },
              { strokeDashoffset: BOLT_LENGTH - 1 }
            ],
            { duration: BOLT_MS, easing: 'cubic-bezier(.4, 0, 1, 1)' }
          )
        )
      );
      if (cancelled) return;
      const moving: Promise<unknown>[] = [
        ...bolts.map((p) =>
          play(p, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS })
        ),
        ...rings.map((c) =>
          play(
            c,
            [
              { opacity: 1, transform: 'scale(0.3)' },
              { opacity: 0, transform: 'scale(1.2)' }
            ],
            { duration: SPARK_MS, easing: 'ease-out' }
          )
        ),
        ...sparks.map((l) =>
          play(
            l,
            [
              { opacity: 1, transform: 'translate(0, 0)' },
              {
                opacity: 0,
                transform: `translate(${l.dataset.dx}px, ${l.dataset.dy}px)`
              }
            ],
            { duration: SPARK_MS, easing: 'ease-out' }
          )
        )
      ];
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
      land(flights.map((f) => f.player));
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
            key={f.player}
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
              <CardImage
                src={getCollectionCardImagePath({
                  path: CARD_SQUARES_PATH,
                  locale,
                  cardNumber: f.cardNumber
                })}
                isOpponent={isOpponent}
                eager
              />
            }
          />
        );
      })}
      <svg ref={svgRef} className={styles.svg}>
        {flights.map((f) => (
          <g key={f.player}>
            <path
              className={styles.glow}
              d={f.bolt}
              pathLength={1}
              style={{ strokeWidth: `${0.09 * f.width}px` }}
            />
            <path
              className={styles.core}
              d={f.bolt}
              pathLength={1}
              style={{ strokeWidth: `${0.025 * f.width}px` }}
            />
            <circle
              className={styles.ring}
              cx={f.impact.x}
              cy={f.impact.y}
              r={0.32 * f.width}
              style={{ strokeWidth: `${0.035 * f.width}px` }}
            />
            {SPARKS.map((s, i) => (
              <line
                key={i}
                className={styles.spark}
                x1={f.impact.x + s.x * 0.08 * f.width}
                y1={f.impact.y + s.y * 0.08 * f.width}
                x2={f.impact.x + s.x * 0.18 * f.width}
                y2={f.impact.y + s.y * 0.18 * f.width}
                data-dx={s.x * 0.35 * f.width}
                data-dy={s.y * 0.35 * f.width}
                style={{ strokeWidth: `${0.025 * f.width}px` }}
              />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
