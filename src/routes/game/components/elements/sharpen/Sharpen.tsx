import React, { useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { landSharpen } from 'features/game/GameSlice';
import { useAnimTurn } from 'features/game/animQueue';
import { Sharpen as SharpenAnim } from 'features/game/sharpen';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import sharpen1 from 'img/elements/sharpen1.webp';
import sharpen2 from 'img/elements/sharpen2.webp';
import sharpen3 from 'img/elements/sharpen3.webp';
import styles from './Sharpen.module.css';

const STRIPS = [sharpen1, sharpen2, sharpen3];
const FRAMES = 15;
const DURATION = 500;

type Pass = {
  uid: string;
  level: number;
  left: number;
  top: number;
  size: number;
  radius: string;
};

const hasSize = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const findWeapon = (player: number, uid: string) => {
  const zones = Array.from(
    document.querySelectorAll<HTMLElement>(
      `[data-anim-anchor="weapon"][data-player="${player}"]`
    )
  ).filter(hasSize);
  return zones.find((z) => z.dataset.uid === uid);
};

export default function Sharpen() {
  const anim = useAppSelector((state: RootState) => state.game.sharpen);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const myTurn = useAnimTurn('sharpen');
  return anim && myTurn ? (
    <SharpenRun
      key={anim.id}
      anim={anim}
      reduced={reducedSetting || osReduced || document.hidden}
    />
  ) : null;
}

function SharpenRun({
  anim,
  reduced
}: {
  anim: SharpenAnim;
  reduced: boolean;
}) {
  const dispatch = useAppDispatch();
  const animRef = useRef(anim);
  animRef.current = anim;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [passes, setPasses] = useState<Pass[] | null>(null);

  const land = () => dispatch(landSharpen({ id: animRef.current.id }));

  useLayoutEffect(() => {
    if (reducedRef.current) {
      land();
      return;
    }
    const next: Pass[] = [];
    animRef.current.targets.forEach(({ player, uid, level }) => {
      const zone = findWeapon(player, uid);
      const img = zone
        ? Array.from(zone.querySelectorAll('img')).find(hasSize)
        : undefined;
      if (!img) return;
      const rect = img.getBoundingClientRect();
      next.push({
        uid,
        level,
        left: rect.left,
        top: rect.top,
        size: Math.min(rect.width, rect.height),
        radius: getComputedStyle(img).borderRadius
      });
    });
    if (next.length === 0) {
      land();
      return;
    }
    setPasses(next);
  }, []);

  useLayoutEffect(() => {
    if (!passes || !layerRef.current) return;
    let cancelled = false;
    const running: Animation[] = [];
    const els = Array.from(
      layerRef.current.querySelectorAll<HTMLElement>('[data-sharpen]')
    );
    Promise.all(
      passes.map((p) => {
        const img = new Image();
        img.src = STRIPS[p.level - 1];
        return img.decode().catch(() => undefined);
      })
    )
      .then(() => {
        if (cancelled) return;
        els.forEach((el) =>
          running.push(
            el.animate(
              [
                { backgroundPosition: '0% 0' },
                { backgroundPosition: '100% 0' }
              ],
              {
                duration: DURATION,
                easing: `steps(${FRAMES}, jump-none)`,
                fill: 'forwards'
              }
            )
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
  }, [passes]);

  if (!passes) return null;
  return (
    <div className={styles.layer} ref={layerRef} aria-hidden>
      {passes.map((p) => (
        <div
          key={p.uid}
          data-sharpen
          className={styles.pass}
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            borderRadius: p.radius,
            backgroundImage: `url(${STRIPS[p.level - 1]})`,
            backgroundSize: `${FRAMES * 100}% 100%`
          }}
        />
      ))}
    </div>
  );
}
