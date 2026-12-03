import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import artSrc from 'img/elements/leviaHairArt.webp';
import flowSrc from 'img/elements/leviaHairFlow.webp';
import {
  findAltArtPath,
  selectCardImagePreferences
} from '../cardImage/CardImage';
import styles from './LeviaHair.module.css';

const LEVIA = 'levia_shadowborn_abomination';
const FLOW_MS = 1500;
const BREATH_MS = 4500;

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
uniform sampler2D uFlow;
uniform float uTime;
uniform float uBreath;
out vec4 outColor;
const vec2 ORIGIN = vec2(30.0, 66.0);
const vec2 SIZE = vec2(390.0, 312.0);
const vec2 FLOW_ORIGIN = vec2(40.0, 70.0);
const float FLOW_SIZE = 250.0;
const vec4 WINDOW = vec4(52.0, 76.0, 398.0, 370.0);
const float FEATHER = 34.0;
const vec2 CENTER = vec2(232.0, 215.0);
const vec2 CHEST = vec2(228.0, 250.0);
const float ZOOM = 0.025;
const float HEAVE = 3.0;
const float LIGHT = 0.12;
const float TRAVEL = 12.0;
vec3 art(vec2 q) {
  return texture(uArt, (q - ORIGIN) / SIZE).rgb;
}
void main() {
  vec2 p = ORIGIN + vUv * SIZE;
  vec2 edge = min(p - WINDOW.xy, WINDOW.zw - p);
  float m = smoothstep(0.0, 1.0, clamp(min(edge.x, edge.y) / FEATHER, 0.0, 1.0));
  vec2 c = p - CHEST;
  float r = length(c) + 0.001;
  vec2 heave = c / r * HEAVE * (r / 70.0) * exp(-r * r / 9800.0);
  vec2 q = p + m * uBreath * (-(p - CENTER) * ZOOM / (1.0 + ZOOM) - heave - vec2(0.0, 1.5));
  vec2 fuv = (q - FLOW_ORIGIN) / FLOW_SIZE;
  vec3 f = texture(uFlow, clamp(fuv, 0.0, 1.0)).rgb;
  vec2 flow = (f.rg * 2.0 - 1.0) * step(0.0, fuv.x) * step(fuv.x, 1.0) * step(0.0, fuv.y) * step(fuv.y, 1.0);
  float p0 = fract(uTime + f.b);
  float p1 = fract(p0 + 0.5);
  vec3 col = mix(art(q - flow * TRAVEL * p0), art(q - flow * TRAVEL * p1), abs(1.0 - 2.0 * p0));
  col *= 1.0 + LIGHT * uBreath * m;
  float a = smoothstep(0.0, 0.25, m);
  outColor = vec4(col * a, a);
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

    Promise.all([loadImage(artSrc), loadImage(flowSrc)])
      .then(([art, flow]) => {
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
        texture(gl, 1, flow, false);
        gl.uniform1i(gl.getUniformLocation(program, 'uArt'), 0);
        gl.uniform1i(gl.getUniformLocation(program, 'uFlow'), 1);
        const time = gl.getUniformLocation(program, 'uTime');
        const breath = gl.getUniformLocation(program, 'uBreath');
        const draw = (now: number) => {
          if (stopped) return;
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.uniform1f(time, (now % (FLOW_MS * 1000)) / FLOW_MS);
          const phase = ((now % BREATH_MS) / BREATH_MS) * Math.PI * 2;
          gl.uniform1f(
            breath,
            Math.max(0, 0.5 - 0.5 * Math.cos(phase) + 0.1 * Math.sin(2 * phase))
          );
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
