import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landRiptideSpikes } from 'features/game/GameSlice';
import { RiptideSpikes as RiptideSpikesAnim } from 'features/game/riptideSpikes';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import styles from './RiptideSpikes.module.css';

const COUNT = 10;
const HEIGHT = 0.45;
const THICKNESS = 0.09;
const OFFSET = 0.02;
const HEIGHTS = [1, 0.78, 0.93, 0.7, 0.97, 0.84, 0.74, 0.9];
const PALETTE = ['#2a0607', '#6f0000', '#af1518', '#d24a4e'];
const RISE_MS = 80;
const HOLD_MS = 200;
const SLIDE_MS = 160;
const PAUSE_MS = 100;
const DURATION = RISE_MS + HOLD_MS + 2 * SLIDE_MS + PAUSE_MS;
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
    transform: 'translateY(50%)',
    offset: at(RISE_MS + HOLD_MS + SLIDE_MS)
  },
  {
    transform: 'translateY(50%)',
    offset: at(RISE_MS + HOLD_MS + SLIDE_MS + PAUSE_MS),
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
  size: number;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

export default function RiptideSpikes() {
  const anim = useAppSelector((state: RootState) => state.game.riptideSpikes);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return anim ? (
    <RiptideSpikesRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced}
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
      const offset = size * OFFSET;
      next.push({
        player,
        left: rect.left,
        top: rect.bottom + offset - height,
        width: rect.width,
        height,
        size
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
    layerRef.current
      .querySelectorAll<SVGGElement>('[data-spike]')
      .forEach((g) => {
        running.push(
          g.animate(FRAMES, { duration: DURATION, fill: 'forwards' })
        );
      });
    Promise.all(running.map((a) => a.finished.catch(() => undefined))).then(
      () => {
        if (!cancelled) land();
      }
    );
    return () => {
      cancelled = true;
      running.forEach((a) => a.cancel());
    };
  }, [rows]);

  if (!rows) return null;
  return (
    <div className={styles.layer} ref={layerRef} aria-hidden>
      {rows.map((r) => {
        const half = (r.size * THICKNESS) / 2;
        const step = r.width / COUNT;
        const litId = `riptide-spikes-lit-${anim.id}-${r.player}`;
        const shadeId = `riptide-spikes-shade-${anim.id}-${r.player}`;
        const clipId = `riptide-spikes-clip-${anim.id}-${r.player}`;
        return (
          <svg
            key={r.player}
            className={styles.row}
            style={{
              left: r.left - half,
              top: r.top,
              width: r.width + 2 * half,
              height: r.height
            }}
            viewBox={`${-half} ${-r.height} ${r.width + 2 * half} ${r.height}`}
          >
            <defs>
              <linearGradient id={litId} x1={0} y1={1} x2={0} y2={0}>
                <stop offset={0} stopColor={PALETTE[0]} />
                <stop offset={0.35} stopColor={PALETTE[1]} />
                <stop offset={0.8} stopColor={PALETTE[2]} />
                <stop offset={1} stopColor={PALETTE[3]} />
              </linearGradient>
              <linearGradient id={shadeId} x1={0} y1={1} x2={0} y2={0}>
                <stop offset={0} stopColor={PALETTE[0]} />
                <stop offset={0.25} stopColor={PALETTE[0]} />
                <stop offset={0.65} stopColor={PALETTE[1]} />
                <stop offset={1} stopColor={PALETTE[2]} />
              </linearGradient>
              <clipPath id={clipId}>
                <rect
                  x={-2 * half}
                  y={-2 * r.height}
                  width={r.width + 4 * half}
                  height={2 * r.height}
                />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              {Array.from({ length: COUNT }, (_, i) => {
                const cx = (i + 0.5) * step;
                const hh = r.height * HEIGHTS[i % HEIGHTS.length];
                const tip = cx + half * 0.15;
                const ridge = cx + half * 0.1;
                return (
                  <g key={i} className={styles.spike} data-spike={i}>
                    <path
                      d={`M${cx - half} 0 L${tip} ${-hh} L${cx + half} 0Z`}
                      fill={`url(#${shadeId})`}
                    />
                    <path
                      d={`M${cx - half} 0 L${tip} ${-hh} L${ridge} 0Z`}
                      fill={`url(#${litId})`}
                    />
                    <path
                      d={`M${cx - half} 0 L${tip} ${-hh} L${cx + half} 0Z`}
                      fill="none"
                      stroke={PALETTE[0]}
                      strokeWidth={0.008 * r.size}
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}
            </g>
          </svg>
        );
      })}
    </div>
  );
}
