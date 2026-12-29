import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landContractCompleted } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import {
  ContractCompleted as ContractCompletedAnim,
  ContractMark
} from 'features/game/contractCompleted';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import styles from './ContractCompleted.module.css';

const FADE_IN_MS = 120;
const HOLD_MS = 900;
const FADE_OUT_MS = 180;
const DURATION = FADE_IN_MS + HOLD_MS + FADE_OUT_MS;
const TRACE_MS = 400;

const FRAMES: Keyframe[] = [
  { opacity: 0, easing: 'ease-out' },
  { opacity: 1, offset: FADE_IN_MS / DURATION },
  {
    opacity: 1,
    offset: (FADE_IN_MS + HOLD_MS) / DURATION,
    easing: 'ease-out'
  },
  { opacity: 0 }
];
const REDUCED_FRAMES: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];
const TRACE_FRAMES: Keyframe[] = [
  { strokeDashoffset: 1.01 },
  { strokeDashoffset: 0 }
];

const MIN_CARD_STROKE = 3;
const MIN_LINK_STROKE = 2;
const CARD_STROKE = 0.028;
const LINK_STROKE = 0.115;

type Border = {
  host: HTMLElement;
  stroke: number;
  inset: number;
  radius: string;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findAnchors = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector));

const linkBorder = (link: number): Border | null => {
  const host = findAnchors(
    `[data-anim-anchor="chain-link"][data-index="${link}"]`
  ).find((el) => el.getBoundingClientRect().height > 0);
  if (!host) return null;
  const stroke = Math.max(MIN_LINK_STROKE, host.offsetHeight * LINK_STROKE);
  return { host, stroke, inset: -stroke / 6, radius: '50%' };
};

const cardBorder = (card: number): Border | null => {
  const host = findAnchors(
    card === 0
      ? '[data-anim-anchor="attack"]'
      : `[data-anim-anchor="reaction"][data-index="${card - 1}"]`
  )
    .map((anchor) => anchor.firstElementChild as HTMLElement | null)
    .find((el) => !!el && hasSize(el));
  if (!host) return null;
  const stroke = Math.max(MIN_CARD_STROKE, host.offsetWidth * CARD_STROKE);
  return { host, stroke, inset: -stroke / 4, radius: '7%' };
};

const placeBorders = (marks: ContractMark[], links: number): Border[] => {
  const borders: Border[] = [];
  marks.forEach(({ link, card }) => {
    const border = link < links ? linkBorder(link) : cardBorder(card);
    if (border && !borders.some((b) => b.host === border.host))
      borders.push(border);
  });
  return borders;
};

export default function ContractCompleted() {
  const anim = useAppSelector(
    (state: RootState) => state.game.contractCompleted
  );
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const myTurn = useAnimTurn('contractCompleted');
  return anim && myTurn ? (
    <ContractCompletedRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced}
    />
  ) : null;
}

function ContractCompletedRun({
  anim,
  reduced
}: {
  anim: ContractCompletedAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const links = useAppSelector(
    (state: RootState) => state.game.oldCombatChain?.length ?? 0
  );
  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const [borders, setBorders] = useState<Border[] | null>(null);

  const land = () => dispatch(landContractCompleted({ id: anim.id }));

  useLayoutEffect(() => {
    const next = document.hidden ? [] : placeBorders(anim.marks, links);
    if (next.length === 0) {
      land();
      return;
    }
    setBorders(next);
  }, []);

  useLayoutEffect(() => {
    if (!borders) return;
    let cancelled = false;
    const fades: Animation[] = [];
    const traces: Animation[] = [];
    svgRefs.current.forEach((svg) => {
      if (!svg) return;
      fades.push(
        svg.animate(reduced ? REDUCED_FRAMES : FRAMES, {
          duration: DURATION,
          fill: 'forwards'
        })
      );
      const rect = svg.querySelector('rect');
      if (reduced || !rect) return;
      traces.push(
        rect.animate(TRACE_FRAMES, {
          duration: TRACE_MS,
          easing: 'ease-in-out',
          fill: 'forwards'
        })
      );
    });
    Promise.all(fades.map((a) => a.finished.catch(() => undefined))).then(
      () => {
        if (!cancelled) land();
      }
    );
    return () => {
      cancelled = true;
      [...fades, ...traces].forEach((a) => a.cancel());
    };
  }, [borders]);

  if (!borders) return null;
  return (
    <>
      {borders.map(({ host, stroke, inset, radius }, ix) =>
        createPortal(
          <svg
            className={styles.border}
            style={{
              inset,
              width: `calc(100% - ${2 * inset}px)`,
              height: `calc(100% - ${2 * inset}px)`
            }}
            ref={(el) => {
              svgRefs.current[ix] = el;
            }}
            aria-hidden
          >
            <rect
              width="100%"
              height="100%"
              rx={radius}
              pathLength={1}
              strokeWidth={stroke}
            />
          </svg>,
          host,
          `${ix}`
        )
      )}
    </>
  );
}
