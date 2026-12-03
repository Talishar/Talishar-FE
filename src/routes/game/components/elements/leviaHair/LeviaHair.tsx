import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import artSrc from 'img/elements/leviaHairArt.webp';
import maskSrc from 'img/elements/leviaHairMask.webp';
import {
  findAltArtPath,
  selectCardImagePreferences
} from '../cardImage/CardImage';
import styles from './LeviaHair.module.css';

const LEVIA = 'levia_shadowborn_abomination';
const LOOP_MS = 3000;

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uArt;
uniform sampler2D uMask;
uniform float uPhase;
out vec4 outColor;
const vec2 ORIGIN = vec2(40.0, 70.0);
const float SIZE = 250.0;
vec2 sway(vec2 p, vec2 anchor, float reach, float amp, float wavelength, float phase, float m, out float w) {
  vec2 v = p - anchor;
  float dist = length(v) + 0.001;
  w = pow(clamp(dist / reach, 0.0, 1.3), 1.5);
  float ph = uPhase - 6.2831853 * dist / wavelength + phase;
  return vec2(-v.y, v.x) / dist * amp * w * (sin(ph) + 0.3 * sin(2.0 * ph + 1.3)) * m;
}
void main() {
  vec2 p = ORIGIN + vUv * SIZE;
  vec2 m = texture(uMask, vUv).rg;
  float wHair;
  float wSide;
  vec2 d = sway(p, vec2(232.0, 128.0), 150.0, 3.5, 80.0, 0.0, m.r, wHair)
    + sway(p, vec2(150.0, 305.0), 100.0, 3.0, 60.0, 1.8, m.g, wSide);
  vec3 c = texture(uArt, (p - d - ORIGIN) / SIZE).rgb;
  float a = max(
    clamp(m.r * 1.6, 0.0, 1.0) * clamp(wHair * 5.0, 0.0, 1.0),
    clamp(m.g * 1.6, 0.0, 1.0) * clamp(wSide * 5.0, 0.0, 1.0)
  );
  outColor = vec4(c * a, a);
}`;

const loadImage = (src: string) => {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
};

const compile = (gl: WebGL2RenderingContext, type: number, src: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
};

const texture = (
  gl: WebGL2RenderingContext,
  unit: number,
  img: HTMLImageElement,
  mipmap: boolean
) => {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
};

export default function LeviaHair({ isPlayer }: { isPlayer?: boolean }) {
  const active = useAppSelector((state: RootState) => {
    const player = isPlayer ? state.game.playerOne : state.game.playerTwo;
    return (
      !!player.bloodDebtImmune &&
      player.Hero?.cardNumber === LEVIA &&
      player.Hero?.facing !== 'DOWN'
    );
  });
  const { altArts, opponentAltArts, altArtsDisabled } = useAppSelector(
    selectCardImagePreferences
  );
  const hasAltArt =
    !altArtsDisabled &&
    !!findAltArtPath(isPlayer ? altArts : opponentAltArts, LEVIA);
  const reducedSetting = useReducedMotionSetting();
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const on = active && !hasAltArt && !reducedSetting && !osReduced;
  const [mounted, setMounted] = useState(on);

  useEffect(() => {
    if (on) setMounted(true);
  }, [on]);

  return mounted ? (
    <HairCanvas on={on} onGone={() => setMounted(false)} />
  ) : null;
}

function HairCanvas({ on, onGone }: { on: boolean; onGone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (!on && !drawn) onGone();
  }, [on, drawn]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', { antialias: false });
    if (!canvas || !gl) return;
    let raf = 0;
    let stopped = false;
    const resize = new ResizeObserver(([entry]) => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(entry.contentRect.width * dpr));
      canvas.height = Math.max(1, Math.round(entry.contentRect.height * dpr));
    });
    resize.observe(canvas);

    Promise.all([loadImage(artSrc), loadImage(maskSrc)])
      .then(([art, mask]) => {
        if (stopped) return;
        const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
        const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
        const program = gl.createProgram();
        if (!vs || !fs || !program) return;
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 3, -1, -1, 3]),
          gl.STATIC_DRAW
        );
        const pos = gl.getAttribLocation(program, 'aPos');
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
        texture(gl, 0, art, true);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        texture(gl, 1, mask, false);
        gl.uniform1i(gl.getUniformLocation(program, 'uArt'), 0);
        gl.uniform1i(gl.getUniformLocation(program, 'uMask'), 1);
        const phase = gl.getUniformLocation(program, 'uPhase');
        const draw = (now: number) => {
          if (stopped) return;
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.uniform1f(phase, ((now % LOOP_MS) / LOOP_MS) * Math.PI * 2);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          raf = requestAnimationFrame(draw);
        };
        setDrawn(true);
        raf = requestAnimationFrame(draw);
      })
      .catch(() => undefined);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={classNames(styles.hair, { [styles.visible]: on && drawn })}
      onTransitionEnd={() => {
        if (!on) onGone();
      }}
    />
  );
}
