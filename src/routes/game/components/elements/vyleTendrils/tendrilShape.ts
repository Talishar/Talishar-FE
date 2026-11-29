import { Cubic, Point, cubicPoint } from '../cardFlight/flightPath';

export type TendrilLayer = 'base' | 'mid' | 'vein';

export type TendrilPath = {
  d: string;
  layer: TendrilLayer;
  width: number;
};

const add = (p: Point, v: Point, k: number): Point => ({
  x: p.x + v.x * k,
  y: p.y + v.y * k
});

const unit = (a: Point, b: Point): Point => {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
};

const smoothD = (pts: Point[]) => {
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += ` C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${
      p2.x - (p3.x - p1.x) / 6
    } ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
  }
  return d;
};

const coil = (c: Cubic, size: number): Point[] => {
  const [a, , , b] = c;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const turns = Math.min(14, Math.max(4, length / (0.55 * size)));
  const samples = Math.ceil(turns * 18);
  const phase = Math.random() * Math.PI * 2;
  const drift = Math.random() * Math.PI * 2;
  const warp = Math.random() * Math.PI * 2;
  const swell = Math.random() * Math.PI * 2;
  const pts: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = cubicPoint(c, t);
    const tan = unit(
      cubicPoint(c, Math.max(0, t - 0.01)),
      cubicPoint(c, Math.min(1, t + 0.01))
    );
    const n = { x: -tan.y, y: tan.x };
    const envelope = Math.pow(Math.sin(Math.PI * t), 0.5);
    const angle =
      phase +
      turns * Math.PI * 2 * (t + 0.035 * Math.sin(warp + t * 3 * Math.PI * 2));
    const radius =
      size * (0.8 + 0.35 * Math.sin(swell + t * 2.3 * Math.PI * 2));
    const sway = 0.22 * size * Math.sin(drift + t * 1.4 * Math.PI * 2);
    const across = envelope * (0.24 * radius * Math.sin(angle) + sway);
    const along = envelope * 0.2 * radius * Math.cos(angle);
    pts.push(add(add(p, n, across), tan, along));
  }
  return pts;
};

export const buildTendril = (spine: Cubic, size: number): TendrilPath[] => {
  const d = smoothD(coil(spine, size));
  return [
    { d, layer: 'base', width: 0.16 },
    { d, layer: 'mid', width: 0.11 },
    { d, layer: 'vein', width: 0.04 }
  ];
};
