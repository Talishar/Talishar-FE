import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landHandDraw } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import { HandDraw as HandDrawAnim } from 'features/game/handDraw';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import { getBottomPlayerID } from '../destroyAnimation/useEquipDestroy';
import styles from './HandDraw.module.css';

const OWN_FLY_MS = 400;
const OWN_LAND_MS = 100;
const OWN_FLY_EASE = 'cubic-bezier(0.215, 0.61, 0.355, 1)';
const OWN_LAND_EASE = 'cubic-bezier(0.3, 0.1, 0.3, 1)';
const SHOW_SCALE = 1.2;
const SHOW_RISE = 0.3;
const SHOW_SPREAD = 1.04;
const OPP_FLY_MS = 500;
const OPP_STAGGER_MS = 80;

type Pose = {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  s: number;
};

type Flight = {
  key: string;
  src: string;
  pos: string;
  radius: string;
  frames: Keyframe[];
  delay: number;
  duration: number;
  from: Pose;
};

type Measured = {
  key: string;
  player: number;
  src: string;
  radius: string;
  size: number;
  start: { x: number; y: number };
  to: Pose;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findVisible = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(hasSize) ??
  null;

const firstVisibleImg = (el: Element) =>
  Array.from(el.querySelectorAll('img')).find(hasSize) ?? null;

const inViewport = (p: Pose) =>
  p.x + p.w / 2 > 0 &&
  p.y + p.h / 2 > 0 &&
  p.x - p.w / 2 < window.innerWidth &&
  p.y - p.h / 2 < window.innerHeight;

const angle = (m: DOMMatrixReadOnly) => (Math.atan2(m.b, m.a) * 180) / Math.PI;

const matrixOf = (node: Element) => {
  const t = getComputedStyle(node).transform;
  return t && t !== 'none' ? new DOMMatrixReadOnly(t) : null;
};

const poseOf = (el: HTMLElement): Pose => {
  let ancR = 0;
  let ancS = 1;
  let node = el.parentElement;
  while (node && node !== document.body) {
    const m = matrixOf(node);
    if (m) {
      ancR += angle(m);
      ancS *= Math.hypot(m.a, m.b);
    }
    node = node.parentElement;
  }
  const own = matrixOf(el);
  const ownR = own ? angle(own) : 0;
  const e = own?.e ?? 0;
  const f = own?.f ?? 0;
  const rad = (ancR * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return {
    x: cx - ancS * (e * cos - f * sin),
    y: cy - ancS * (e * sin + f * cos),
    w: el.offsetWidth * ancS,
    h: el.offsetHeight * ancS,
    r: ancR + ownR,
    s: 1
  };
};

const frame = (p: Pose): Keyframe => ({
  transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${p.r}deg) scale(${p.s})`,
  width: `${p.w}px`,
  height: `${p.h}px`
});

const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

export default function HandDraw() {
  const anim = useAppSelector((state: RootState) => state.game.handDraw);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const myTurn = useAnimTurn('handDraw');
  return anim && myTurn ? (
    <HandDrawRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced || document.hidden}
    />
  ) : null;
}

function HandDrawRun({
  anim,
  reduced
}: {
  anim: HandDrawAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const layerRef = useRef<HTMLDivElement>(null);
  const [flights, setFlights] = useState<Flight[] | null>(null);

  const bottomID = useAppSelector((state: RootState) =>
    getBottomPlayerID(state.game.gameInfo.playerID)
  );

  const land = (keys: string[]) =>
    dispatch(landHandDraw({ id: animRef.current.id, keys }));

  useLayoutEffect(() => {
    const targets = animRef.current.flights;
    if (reducedRef.current) {
      land(targets.map((t) => t.key));
      return;
    }
    const raf = requestAnimationFrame(() => {
      const missing: string[] = [];
      const measured: Measured[] = [];
      targets.forEach((target) => {
        const deck = findVisible(
          `[data-anim-anchor="deck"][data-player="${target.player}"]`
        );
        if (!deck) {
          missing.push(target.key);
          return;
        }
        const deckImg = firstVisibleImg(deck);
        const deckRect = deckImg
          ? deckImg.getBoundingClientRect()
          : deck.getBoundingClientRect();
        const size = deckImg
          ? deckRect.width
          : Math.min(deckRect.width, deckRect.height);
        let el: HTMLElement | null = target.uid
          ? findVisible(`[data-hand-uid="${target.uid}"]`)
          : null;
        if (!el) {
          const anchor = findVisible(
            `[data-anim-anchor="hand"][data-player="${target.player}"]`
          );
          const child = anchor?.children[target.slot];
          el = child instanceof HTMLElement ? child : null;
        }
        const rect = el?.getBoundingClientRect();
        if (!el || !rect || size <= 0 || rect.width <= 0 || rect.height <= 0) {
          missing.push(target.key);
          return;
        }
        const to = poseOf(el);
        if (!inViewport(to)) {
          missing.push(target.key);
          return;
        }
        const img = firstVisibleImg(el) ?? el.querySelector('img');
        const src = img
          ? img.currentSrc || img.getAttribute('src') || ''
          : deckImg?.currentSrc ?? '';
        if (!src) {
          missing.push(target.key);
          return;
        }
        const radiusSource = img ?? deckImg;
        measured.push({
          key: target.key,
          player: target.player,
          src,
          radius: radiusSource
            ? getComputedStyle(radiusSource).borderRadius
            : '',
          size,
          start: {
            x: deckRect.left + deckRect.width / 2,
            y: deckRect.top + deckRect.height / 2
          },
          to
        });
      });
      const next: Flight[] = [];
      [1, 2].forEach((player) => {
        const group = measured.filter((m) => m.player === player);
        if (group.length === 0) return;
        const own = player === bottomID;
        const mx = mean(group.map((m) => m.to.x));
        const my = mean(group.map((m) => m.to.y));
        group.forEach((m, i) => {
          const T = m.to;
          const S: Pose = {
            x: m.start.x,
            y: m.start.y,
            w: m.size,
            h: m.size,
            r: T.r,
            s: 1
          };
          if (own) {
            const P: Pose = {
              x:
                mx +
                (i - (group.length - 1) / 2) * SHOW_SPREAD * T.w * SHOW_SCALE,
              y: my - SHOW_RISE * m.size,
              w: T.w,
              h: T.h,
              r: T.r,
              s: SHOW_SCALE
            };
            next.push({
              key: m.key,
              src: m.src,
              pos: '50% 22%',
              radius: m.radius,
              frames: [
                { ...frame(S), easing: OWN_FLY_EASE },
                {
                  ...frame(P),
                  offset: OWN_FLY_MS / (OWN_FLY_MS + OWN_LAND_MS),
                  easing: OWN_LAND_EASE
                },
                frame(T)
              ],
              delay: 0,
              duration: OWN_FLY_MS + OWN_LAND_MS,
              from: S
            });
          } else {
            next.push({
              key: m.key,
              src: m.src,
              pos: '50% 50%',
              radius: m.radius,
              frames: [{ ...frame(S), easing: 'linear' }, frame(T)],
              delay: i * OPP_STAGGER_MS,
              duration: OPP_FLY_MS,
              from: S
            });
          }
        });
      });
      if (missing.length) land(missing);
      setFlights(next);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useLayoutEffect(() => {
    if (!flights || flights.length === 0 || !layerRef.current) return;
    let cancelled = false;
    const running: Animation[] = [];
    const layer = layerRef.current;
    flights.forEach((f) => {
      const el = layer.querySelector(`[data-flier="${f.key}"]`);
      if (!el) return;
      const a = el.animate(f.frames, {
        duration: f.duration,
        delay: f.delay,
        fill: 'both'
      });
      running.push(a);
      a.finished.then(
        () => {
          if (!cancelled) land([f.key]);
        },
        () => undefined
      );
    });
    return () => {
      cancelled = true;
      running.forEach((a) => a.cancel());
    };
  }, [flights]);

  if (!flights || flights.length === 0) return null;
  const live = new Set(anim.flights.map((f) => f.key));
  return createPortal(
    <div className={styles.layer} ref={layerRef} aria-hidden>
      {flights
        .filter((f) => live.has(f.key))
        .map((f) => {
          const start = frame(f.from);
          return (
            <div
              key={f.key}
              className={styles.flier}
              data-flier={f.key}
              style={{
                transform: start.transform as string,
                width: start.width as string,
                height: start.height as string
              }}
            >
              <img
                src={f.src}
                alt=""
                draggable={false}
                style={{ objectPosition: f.pos, borderRadius: f.radius }}
              />
            </div>
          );
        })}
    </div>,
    document.body
  );
}
