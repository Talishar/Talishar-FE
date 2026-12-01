import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landDeckPut } from 'features/game/GameSlice';
import { DeckPut as DeckPutAnim } from 'features/game/deckPut';
import { getDeckPutSource } from 'features/game/deckPutSources';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import { useLanguageSelector } from 'hooks/useLanguageSelector';
import { CARD_SQUARES_PATH, getCollectionCardImagePath } from 'utils';
import { getBottomPlayerID } from '../destroyAnimation/useEquipDestroy';
import styles from './DeckPut.module.css';

const FLY_MS = 320;
const LAND_MS = 180;
const TOTAL_MS = FLY_MS + LAND_MS;
const FLY_EASE = 'cubic-bezier(.3, .1, .3, 1)';
const LAND_EASE = 'cubic-bezier(.2, .7, .3, 1)';
const SET_D = 0.1;
const SLIDE_D = 1;
const TILT = -20;
const EDGE = 0.05;

type Pose = { x: number; y: number; w: number; h: number; r: number };

type Flight = {
  key: string;
  bottom: boolean;
  src: string;
  backNumber: string;
  backPos: string;
  radius: string;
  edge: number;
  from: Pose;
  at: Pose;
  to: Pose;
  hole: string;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findVisible = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(hasSize) ??
  null;

const centerOf = (r: DOMRect) => ({
  x: r.left + r.width / 2,
  y: r.top + r.height / 2
});

const unit = (dx: number, dy: number, fallback: { x: number; y: number }) => {
  const len = Math.hypot(dx, dy);
  return len < 1 ? fallback : { x: dx / len, y: dy / len };
};

const transformOf = (p: Pose) =>
  `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${p.r}deg)`;

const poseFrame = (p: Pose): Keyframe => ({
  transform: transformOf(p),
  width: `${p.w}px`,
  height: `${p.h}px`
});

const SPLIT = FLY_MS / TOTAL_MS;

const topFrames = (f: Flight): Keyframe[] => [
  { ...poseFrame(f.from), easing: FLY_EASE },
  { ...poseFrame(f.at), offset: SPLIT, easing: LAND_EASE },
  poseFrame(f.to)
];

const bottomFrames = (f: Flight, under: boolean): Keyframe[] => {
  const before = under ? 0 : 1;
  const after = under ? 1 : 0;
  return [
    { ...poseFrame(f.from), opacity: before, easing: FLY_EASE },
    { ...poseFrame(f.at), opacity: before, offset: SPLIT },
    { ...poseFrame(f.at), opacity: after, offset: SPLIT, easing: LAND_EASE },
    { ...poseFrame(f.to), opacity: after }
  ];
};

export default function DeckPut() {
  const anim = useAppSelector((state: RootState) => state.game.deckPut);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return anim ? (
    <DeckPutRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced}
    />
  ) : null;
}

function DeckPutRun({
  anim,
  reduced
}: {
  anim: DeckPutAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const { getLanguage } = useLanguageSelector();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const layerRef = useRef<HTMLDivElement>(null);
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

  const land = (keys: string[]) =>
    dispatch(landDeckPut({ id: animRef.current.id, keys }));

  useLayoutEffect(() => {
    const targets = animRef.current.flights;
    if (reducedRef.current) {
      land(targets.map((t) => t.key));
      return;
    }
    const missing: string[] = [];
    const next: Flight[] = [];
    targets.forEach((target) => {
      const source = getDeckPutSource(target.key);
      const deck = findVisible(
        `[data-anim-anchor="deck"][data-player="${target.deckPlayer}"]`
      );
      if (!source || !deck) {
        missing.push(target.key);
        return;
      }
      const deckImg =
        Array.from(deck.querySelectorAll('img')).find(hasSize) ?? null;
      const deckRect = deckImg
        ? deckImg.getBoundingClientRect()
        : deck.getBoundingClientRect();
      const d = centerOf(deckRect);
      const size = deckImg ? null : Math.min(deckRect.width, deckRect.height);
      const w = size ?? deckRect.width;
      const h = size ?? deckRect.height;
      const to: Pose = { x: d.x, y: d.y, w, h, r: 0 };
      let at: Pose;
      if (target.bottom) {
        const pitch = findVisible(
          `[data-anim-anchor="pitch"][data-player="${target.deckPlayer}"]`
        );
        const p = pitch ? centerOf(pitch.getBoundingClientRect()) : null;
        const dir = p
          ? unit(p.x - d.x, p.y - d.y, { x: -1, y: 0 })
          : { x: Math.sign(source.x - d.x) || -1, y: 0 };
        const reach =
          Math.min(
            dir.x ? w / Math.abs(dir.x) : Infinity,
            dir.y ? h / Math.abs(dir.y) : Infinity
          ) * SLIDE_D;
        at = { x: d.x + dir.x * reach, y: d.y + dir.y * reach, w, h, r: TILT };
      } else {
        const u = unit(source.x - d.x, source.y - d.y, { x: 0, y: 1 });
        const k = SET_D * w;
        at = { x: d.x + u.x * k, y: d.y + u.y * k, w, h, r: 0 };
      }
      const left = d.x - w / 2;
      const top = d.y - h / 2;
      const right = left + w;
      const bottom = top + h;
      const style = deckImg ? getComputedStyle(deckImg) : null;
      next.push({
        key: target.key,
        bottom: target.bottom,
        src: deckImg?.currentSrc ?? '',
        backNumber:
          (target.deckPlayer === bottomID ? bottomBack : topBack) ?? 'CardBack',
        backPos: style?.objectPosition ?? '',
        radius: style?.borderRadius ?? '',
        edge: EDGE * w,
        from: source,
        at,
        to,
        hole: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px, ${left}px ${top}px)`
      });
    });
    if (missing.length) land(missing);
    setFlights(next);
  }, []);

  useLayoutEffect(() => {
    if (!flights || flights.length === 0 || !layerRef.current) return;
    let cancelled = false;
    const running: Animation[] = [];
    const layer = layerRef.current;
    flights.forEach((f, i) => {
      const over = layer.querySelector(`[data-flier="${i}-over"]`);
      const under = layer.querySelector(`[data-flier="${i}-under"]`);
      if (f.bottom) {
        if (over)
          running.push(
            over.animate(bottomFrames(f, false), {
              duration: TOTAL_MS,
              fill: 'both'
            })
          );
        if (under)
          running.push(
            under.animate(bottomFrames(f, true), {
              duration: TOTAL_MS,
              fill: 'both'
            })
          );
      } else if (over) {
        running.push(
          over.animate(topFrames(f), { duration: TOTAL_MS, fill: 'both' })
        );
      }
    });
    Promise.all(running.map((a) => a.finished.catch(() => undefined))).then(
      () => {
        if (!cancelled) land(flights.map((f) => f.key));
      }
    );
    return () => {
      cancelled = true;
      running.forEach((a) => a.cancel());
    };
  }, [flights]);

  if (!flights || flights.length === 0) return null;
  const locale = getLanguage();
  const flier = (f: Flight, id: string) => (
    <div
      className={styles.flier}
      data-flier={id}
      style={{
        width: f.from.w,
        height: f.from.h,
        transform: transformOf(f.from)
      }}
    >
      <img
        src={
          f.src ||
          getCollectionCardImagePath({
            path: CARD_SQUARES_PATH,
            locale,
            cardNumber: f.backNumber
          })
        }
        alt=""
        draggable={false}
        style={{ objectPosition: f.backPos, borderRadius: f.radius }}
      />
      <span
        className={styles.edge}
        style={{ borderWidth: `${f.edge}px 0`, borderRadius: f.radius }}
      />
    </div>
  );
  return (
    <div className={styles.layer} ref={layerRef} aria-hidden>
      {flights.map((f, i) => (
        <React.Fragment key={f.key}>
          {f.bottom && (
            <div className={styles.under} style={{ clipPath: f.hole }}>
              {flier(f, `${i}-under`)}
            </div>
          )}
          {flier(f, `${i}-over`)}
        </React.Fragment>
      ))}
    </div>
  );
}
