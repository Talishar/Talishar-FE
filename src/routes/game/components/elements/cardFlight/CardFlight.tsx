import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { Box } from './flightPath';
import styles from './CardFlight.module.css';

export type CardFlightHandle = {
  outer: HTMLDivElement | null;
  inner: HTMLDivElement | null;
  back: HTMLDivElement | null;
  face: HTMLDivElement | null;
};

type Props = {
  box: Box;
  back: React.ReactNode;
  face: React.ReactNode;
  backObjectPosition?: string;
  faceObjectPosition?: string;
  children?: React.ReactNode;
};

const CardFlight = forwardRef<CardFlightHandle, Props>(
  (
    { box, back, face, backObjectPosition, faceObjectPosition, children },
    ref
  ) => {
    const outerRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);
    const backRef = useRef<HTMLDivElement>(null);
    const faceRef = useRef<HTMLDivElement>(null);
    useImperativeHandle(ref, () => ({
      get outer() {
        return outerRef.current;
      },
      get inner() {
        return innerRef.current;
      },
      get back() {
        return backRef.current;
      },
      get face() {
        return faceRef.current;
      }
    }));
    const style = {
      width: `${box.width}px`,
      height: `${box.height}px`,
      transform: `translate(${box.left}px, ${box.top}px)`,
      '--flight-back-pos': backObjectPosition,
      '--flight-face-pos': faceObjectPosition
    } as React.CSSProperties;
    return (
      <div ref={outerRef} className={styles.outer} style={style}>
        <div ref={innerRef} className={styles.inner}>
          <div ref={backRef} className={styles.back}>
            {back}
          </div>
          <div ref={faceRef} className={styles.face}>
            {face}
          </div>
        </div>
        {children}
      </div>
    );
  }
);

CardFlight.displayName = 'CardFlight';
export default CardFlight;
