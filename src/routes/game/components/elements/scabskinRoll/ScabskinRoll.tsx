import React, { useLayoutEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import {
  GiDiceSixFacesFive,
  GiDiceSixFacesFour,
  GiDiceSixFacesOne,
  GiDiceSixFacesSix,
  GiDiceSixFacesThree,
  GiDiceSixFacesTwo
} from 'react-icons/gi';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landScabskinRoll } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import { ScabskinRoll as ScabskinRollAnim } from 'features/game/scabskinRoll';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import styles from './ScabskinRoll.module.css';

const FADE_IN_MS = 120;
const HOLD_MS = 1500;
const FADE_OUT_MS = 180;
const DURATION = FADE_IN_MS + HOLD_MS + FADE_OUT_MS;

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

const CARD = 140;
const WIDTH = 148;
const HEIGHT = 140;
const GAP = 11;
const MIN_SCALE = 0.75;
const EDGE = 4;

const FACES = [[1], [2, 3], [4, 5], [6]];
const ICONS = [
  GiDiceSixFacesOne,
  GiDiceSixFacesTwo,
  GiDiceSixFacesThree,
  GiDiceSixFacesFour,
  GiDiceSixFacesFive,
  GiDiceSixFacesSix
];

type Panel = {
  left: number;
  top: number;
  width: number;
  height: number;
  fontSize: number;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const placePanel = (rect: DOMRect): Panel => {
  const cardScale = rect.height / CARD;
  const scale = Math.max(MIN_SCALE, cardScale);
  const width = WIDTH * scale;
  const height = HEIGHT * scale;
  const gap = GAP * Math.min(1, cardScale);
  const onLeft = rect.left + rect.width / 2 < window.innerWidth / 2;
  const onBottom = rect.top + rect.height / 2 > window.innerHeight / 2;
  const top = onBottom ? rect.top : rect.bottom - height;
  return {
    left: onLeft ? rect.right + gap : rect.left - gap - width,
    top:
      scale > cardScale
        ? Math.max(EDGE, Math.min(top, window.innerHeight - EDGE - height))
        : top,
    width,
    height,
    fontSize: 16 * scale
  };
};

export default function ScabskinRoll() {
  const anim = useAppSelector((state: RootState) => state.game.scabskinRoll);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const myTurn = useAnimTurn('scabskinRoll');
  return anim && myTurn ? (
    <ScabskinRollRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced}
    />
  ) : null;
}

function ScabskinRollRun({
  anim,
  reduced
}: {
  anim: ScabskinRollAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);

  const land = () => dispatch(landScabskinRoll({ id: anim.id }));

  useLayoutEffect(() => {
    const zone = document.hidden
      ? undefined
      : Array.from(
          document.querySelectorAll<HTMLElement>(
            `[data-anim-anchor="equipment"][data-slot="Legs"][data-player="${anim.player}"]`
          )
        ).find(hasSize);
    if (!zone) {
      land();
      return;
    }
    const img = Array.from(zone.querySelectorAll('img')).find(hasSize);
    setPanel(placePanel((img ?? zone).getBoundingClientRect()));
  }, []);

  useLayoutEffect(() => {
    if (!panel || !panelRef.current) return;
    let cancelled = false;
    const running = panelRef.current.animate(
      reduced ? REDUCED_FRAMES : FRAMES,
      { duration: DURATION, fill: 'forwards' }
    );
    running.finished
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) land();
      });
    return () => {
      cancelled = true;
      running.cancel();
    };
  }, [panel]);

  if (!panel) return null;
  return (
    <div className={styles.layer} aria-hidden>
      <div className={styles.panel} style={panel} ref={panelRef}>
        {FACES.map((faces, gain) => (
          <div
            key={gain}
            className={classNames(styles.row, {
              [styles.dim]: gain !== Math.floor(anim.roll / 2)
            })}
          >
            <span className={styles.faces}>
              {faces.map((face) => {
                const Icon = ICONS[face - 1];
                const dim =
                  gain === Math.floor(anim.roll / 2) && face !== anim.roll;
                return (
                  <Icon key={face} className={dim ? styles.dim : undefined} />
                );
              })}
            </span>
            <span
              className={classNames(styles.value, {
                [styles.none]: gain === 0,
                [styles.gain]: gain > 1
              })}
            >
              {`${gain ? `+${gain}` : 0} AP`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
