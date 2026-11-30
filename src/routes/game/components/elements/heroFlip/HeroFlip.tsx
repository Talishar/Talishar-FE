import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landHeroFlip } from 'features/game/GameSlice';
import { HeroFlip as HeroFlipAnim } from 'features/game/heroFlip';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import CardImage from '../cardImage/CardImage';
import { getBottomPlayerID } from '../destroyAnimation/useEquipDestroy';
import styles from './HeroFlip.module.css';

const DURATION_MS = 500;
const EASING = 'cubic-bezier(.4, 0, .2, 1)';
const PERSPECTIVE = 6.68;
const LIFT = 1.05;
const EDGE = 0.01;
const MIN_EDGE_PX = 1.5;
const PRELOAD_MS = 400;

type Flip = {
  player: number;
  dir: number;
  fromSrc: string;
  toSrc: string;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  angle: number;
  radius: string;
  objectFit: string;
  objectPosition: string;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const imageFor = (src: string, cardNumber: string) => {
  const cut = src.lastIndexOf('/');
  const cropped = /_cropped\.webp(\?|$)/.test(src);
  return `${src.slice(0, cut)}/${cardNumber}${cropped ? '_cropped' : ''}.webp`;
};

const loaded = (img: HTMLImageElement) =>
  img.complete
    ? Promise.resolve()
    : new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });

export default function HeroFlip() {
  const anim = useAppSelector((state: RootState) => state.game.heroFlip);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return anim ? (
    <HeroFlipRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced}
    />
  ) : null;
}

function HeroFlipRun({
  anim,
  reduced
}: {
  anim: HeroFlipAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [flips, setFlips] = useState<Flip[] | null>(null);
  const bottomID = useAppSelector((state: RootState) =>
    getBottomPlayerID(state.game.gameInfo.playerID)
  );

  const land = () => dispatch(landHeroFlip({ id: animRef.current.id }));

  useLayoutEffect(() => {
    if (reducedRef.current) {
      land();
      return;
    }
    const next: Flip[] = [];
    animRef.current.flips.forEach(({ player, from, to, toBack }) => {
      const zone = Array.from(
        document.querySelectorAll<HTMLElement>(`[data-hero-flip="${player}"]`)
      ).find(hasSize);
      const img = zone
        ? Array.from(zone.querySelectorAll('img')).find(hasSize)
        : undefined;
      if (!zone || !img) return;
      const src = img.currentSrc || img.src;
      if (!src) return;
      let angle = 0;
      for (
        let el: Element | null = img;
        el && el !== zone.parentElement;
        el = el.parentElement
      ) {
        const t = getComputedStyle(el).transform;
        if (t && t !== 'none') {
          const m = new DOMMatrixReadOnly(t);
          angle += Math.atan2(m.b, m.a);
        }
      }
      const rect = img.getBoundingClientRect();
      const style = getComputedStyle(img);
      next.push({
        player,
        dir: toBack ? 1 : -1,
        fromSrc: imageFor(src, from),
        toSrc: imageFor(src, to),
        centerX: rect.left + rect.width / 2,
        centerY: rect.top + rect.height / 2,
        width: img.offsetWidth || rect.width,
        height: img.offsetHeight || rect.height,
        angle,
        radius: style.borderRadius,
        objectFit: style.objectFit,
        objectPosition: style.objectPosition
      });
    });
    if (next.length === 0) {
      land();
      return;
    }
    setFlips(next);
  }, []);

  useLayoutEffect(() => {
    if (!flips) return;
    let cancelled = false;
    const running: Animation[] = [];
    const cards = flips.map((_, i) => cardRefs.current[i]);
    const run = async () => {
      const images = cards.flatMap((c) =>
        Array.from(c?.querySelectorAll('img') ?? [])
      );
      await Promise.race([
        Promise.all(images.map(loaded)),
        new Promise((resolve) => setTimeout(resolve, PRELOAD_MS))
      ]);
      if (cancelled) return;
      await Promise.all(
        flips.map((f, i) => {
          const card = cards[i];
          if (!card) return Promise.resolve();
          const a = card.animate(
            [
              { transform: 'rotateY(0deg) scale(1)' },
              { transform: `rotateY(${90 * f.dir}deg) scale(${LIFT})` },
              { transform: `rotateY(${180 * f.dir}deg) scale(1)` }
            ],
            { duration: DURATION_MS, easing: EASING, fill: 'both' }
          );
          running.push(a);
          return a.finished.catch(() => undefined);
        })
      );
      if (cancelled) return;
      land();
    };
    run();
    return () => {
      cancelled = true;
      running.forEach((a) => a.cancel());
    };
  }, [flips]);

  if (!flips) return null;
  return (
    <div className={styles.layer} aria-hidden>
      {flips.map((f, i) => {
        const edge = Math.max(MIN_EDGE_PX, f.width * EDGE);
        const inset = (parseFloat(f.radius) || f.width * 0.06) * 0.7;
        const isOpponent = f.player !== bottomID;
        const imgStyle: React.CSSProperties = {
          borderRadius: f.radius,
          objectFit: f.objectFit as React.CSSProperties['objectFit'],
          objectPosition: f.objectPosition
        };
        return (
          <div
            key={f.player}
            className={styles.stage}
            style={{
              left: f.centerX - f.width / 2,
              top: f.centerY - f.height / 2,
              width: f.width,
              height: f.height,
              transform: f.angle ? `rotate(${f.angle}rad)` : undefined,
              perspective: `${f.width * PERSPECTIVE}px`
            }}
          >
            <div
              className={styles.card}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
            >
              <div
                className={styles.face}
                style={{
                  transform: `translateZ(${edge / 2}px)`,
                  borderRadius: f.radius
                }}
              >
                <div style={imgStyle} className={styles.fill}>
                  <CardImage
                    src={f.fromSrc}
                    isOpponent={isOpponent}
                    className={styles.img}
                    eager
                  />
                </div>
              </div>
              <div
                className={styles.face}
                style={{
                  transform: `rotateY(180deg) translateZ(${edge / 2}px)`,
                  borderRadius: f.radius
                }}
              >
                <div style={imgStyle} className={styles.fill}>
                  <CardImage
                    src={f.toSrc}
                    isOpponent={isOpponent}
                    className={styles.img}
                    eager
                  />
                </div>
              </div>
              {[-edge / 2, f.width - edge / 2].map((left) => (
                <div
                  key={left}
                  className={styles.edge}
                  style={{
                    left,
                    top: inset,
                    width: edge,
                    height: f.height - 2 * inset
                  }}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
