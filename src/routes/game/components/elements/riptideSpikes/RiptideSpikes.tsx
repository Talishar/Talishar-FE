import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landRiptideSpikes } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import { RiptideSpikes as RiptideSpikesAnim } from 'features/game/riptideSpikes';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import spikesImg from 'img/elements/riptideSpikes.webp';
import styles from './RiptideSpikes.module.css';

const HEIGHT = 0.55;
const OVERHANG = 0.05;
const OFFSET = 0.02;
const RISE_MS = 80;
const HOLD_MS = 600;
const EASE_MS = 200;
const DROP_MS = 120;
const EASE_DEPTH = 0.2;
const DURATION = RISE_MS + HOLD_MS + EASE_MS + DROP_MS;
const at = (ms: number) => ms / DURATION;

const FRAMES: Keyframe[] = [
  { transform: 'translateY(100%)', easing: 'ease-out' },
  { transform: 'translateY(0)', offset: at(RISE_MS) },
  {
    transform: 'translateY(0)',
    offset: at(RISE_MS + HOLD_MS),
    easing: 'ease-in-out'
  },
  {
    transform: `translateY(${EASE_DEPTH * 100}%)`,
    offset: at(RISE_MS + HOLD_MS + EASE_MS),
    easing: 'ease-in'
  },
  { transform: 'translateY(100%)' }
];

type Row = {
  player: number;
  left: number;
  top: number;
  width: number;
  height: number;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

export default function RiptideSpikes() {
  const anim = useAppSelector((state: RootState) => state.game.riptideSpikes);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const myTurn = useAnimTurn('riptideSpikes');
  return anim && myTurn ? (
    <RiptideSpikesRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced || document.hidden}
    />
  ) : null;
}

function RiptideSpikesRun({
  anim,
  reduced
}: {
  anim: RiptideSpikesAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);

  const land = () => dispatch(landRiptideSpikes({ id: animRef.current.id }));

  useLayoutEffect(() => {
    if (reducedRef.current) {
      land();
      return;
    }
    const next: Row[] = [];
    animRef.current.targets.forEach((player) => {
      const zone = Array.from(
        document.querySelectorAll<HTMLElement>(
          `[data-anim-anchor="hero"][data-player="${player}"]`
        )
      ).find(hasSize);
      const img = zone
        ? Array.from(zone.querySelectorAll('img')).find(hasSize)
        : undefined;
      const rect = (img ?? zone)?.getBoundingClientRect();
      if (!rect) return;
      const size = rect.width;
      const height = size * HEIGHT;
      next.push({
        player,
        left: rect.left - size * OVERHANG,
        top: rect.bottom + size * OFFSET - height,
        width: size * (1 + 2 * OVERHANG),
        height
      });
    });
    if (next.length === 0) {
      land();
      return;
    }
    setRows(next);
  }, []);

  useLayoutEffect(() => {
    if (!rows || !layerRef.current) return;
    let cancelled = false;
    const running: Animation[] = [];
    const imgs = Array.from(layerRef.current.querySelectorAll('img'));
    Promise.all(imgs.map((img) => img.decode().catch(() => undefined)))
      .then(() => {
        if (cancelled) return;
        imgs.forEach((img) =>
          running.push(
            img.animate(FRAMES, { duration: DURATION, fill: 'forwards' })
          )
        );
        return Promise.all(
          running.map((a) => a.finished.catch(() => undefined))
        );
      })
      .then(() => {
        if (!cancelled) land();
      });
    return () => {
      cancelled = true;
      running.forEach((a) => a.cancel());
    };
  }, [rows]);

  if (!rows) return null;
  return (
    <div className={styles.layer} ref={layerRef} aria-hidden>
      {rows.map((r) => (
        <div
          key={r.player}
          className={styles.row}
          style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
        >
          <img className={styles.spikes} src={spikesImg} alt="" />
        </div>
      ))}
    </div>
  );
}
