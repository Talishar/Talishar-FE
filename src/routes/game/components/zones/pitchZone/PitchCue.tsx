import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import styles from './PitchZone.module.css';

const MAX_PIPS = 6;
const CUE_INITIAL = { opacity: 0 };
const CUE_ANIMATE = { opacity: 1, transition: { duration: 0.15 } };
const CUE_EXIT = { opacity: 0, transition: { duration: 0.18 } };

export type PitchCost = { cost: number; paid: number };

export const usePitchCost = (
  isPlayer: boolean | undefined,
  zonePlayerID: number
): PitchCost | null => {
  const cost = useAppSelector((state: RootState) =>
    isPlayer ? state.game.playerOne.PitchCost ?? 0 : 0
  );
  const paid = useAppSelector((state: RootState) =>
    isPlayer ? Number(state.game.playerOne.PitchRemaining) || 0 : 0
  );
  const flying = useAppSelector(
    (state: RootState) =>
      !!isPlayer &&
      !!state.game.cardPitch?.flights.some((f) => f.player === zonePlayerID)
  );
  const settled = useRef<PitchCost | null>(null);
  const now = cost > 0 ? { cost, paid } : null;
  useEffect(() => {
    if (!flying) settled.current = now;
  });
  return flying ? settled.current : now;
};

export const PitchEdge = ({ active }: { active: boolean }) => (
  <AnimatePresence>
    {active && (
      <motion.div
        key="edge"
        className={styles.cueEdge}
        initial={CUE_INITIAL}
        animate={CUE_ANIMATE}
        exit={CUE_EXIT}
      />
    )}
  </AnimatePresence>
);

export const PitchPips = ({ cost, paid }: PitchCost) => (
  <div className={styles.pips}>
    {cost > MAX_PIPS ? (
      <div className={`${styles.pip} ${styles.pipCount}`}>
        {paid}/{cost}
      </div>
    ) : (
      Array.from({ length: cost }, (_, i) => (
        <div
          key={i}
          className={i < paid ? styles.pip : `${styles.pip} ${styles.pipOwed}`}
        />
      ))
    )}
  </div>
);
