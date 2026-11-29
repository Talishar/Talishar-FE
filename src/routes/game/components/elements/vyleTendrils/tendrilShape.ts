import { Cubic, Point, cubicPoint } from '../cardFlight/flightPath';

export type TendrilLayer = 'glow' | 'base' | 'thorn' | 'mid' | 'vein';

export type TendrilPath = {
  d: string;
  layer: TendrilLayer;
  width: number;
  grow: [number, number];
  retract: [number, number];
  origin?: Point;
};

const SAMPLES = 18;
const LAYER_ORDER: TendrilLayer[] = ['glow', 'base', 'thorn', 'mid', 'vein'];
const THORN_MS = 120;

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

const writhe = (c: Cubic, amp: number): Point[] => {
  const phase = Math.random() * Math.PI * 2;
  const freq = 1.6 + Math.random() * 1.6;
  const pts: Point[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const p = cubicPoint(c, t);
    const tan = unit(
      cubicPoint(c, Math.max(0, t - 0.02)),
      cubicPoint(c, Math.min(1, t + 0.02))
    );
    const n = { x: -tan.y, y: tan.x };
    const envelope = Math.pow(Math.sin(Math.PI * t), 0.8);
    const wave =
      0.7 * Math.sin(phase + t * freq * Math.PI * 2) +
      0.3 * (Math.random() * 2 - 1);
    pts.push(add(p, n, amp * envelope * wave));
  }
  return pts;
};

const reshape = (c: Cubic, from: Point, to: Point, bow: number): Cubic => {
  const [a, b, cc, d] = c;
  return [
    from,
    add(from, { x: b.x - a.x, y: b.y - a.y }, bow),
    add(to, { x: cc.x - d.x, y: cc.y - d.y }, bow),
    to
  ];
};

export const buildTendril = (
  spine: Cubic,
  size: number,
  growMs: number,
  retractMs: number
): TendrilPath[] => {
  const paths: TendrilPath[] = [];
  const main = writhe(spine, 0.16 * size);
  const mainD = smoothD(main);
  const grow = (delay: number): [number, number] => [delay, growMs - delay];
  const retract = (delay: number): [number, number] => [
    delay,
    retractMs - delay
  ];
  paths.push(
    {
      d: mainD,
      layer: 'glow',
      width: 0.26,
      grow: grow(0),
      retract: retract(0)
    },
    {
      d: mainD,
      layer: 'base',
      width: 0.13,
      grow: grow(0),
      retract: retract(0)
    },
    { d: mainD, layer: 'mid', width: 0.08, grow: grow(0), retract: retract(0) },
    {
      d: mainD,
      layer: 'vein',
      width: 0.035,
      grow: grow(0),
      retract: retract(0)
    }
  );

  const [a, , , b] = spine;
  const along = unit(a, b);
  const across = { x: -along.y, y: along.x };
  for (let i = 0; i < 3; i++) {
    const spread = (i - 1) * 0.28 + (Math.random() - 0.5) * 0.18;
    const to = add(b, across, spread * size);
    const from = add(a, across, (Math.random() - 0.5) * 0.2 * size);
    const bow = 0.3 + Math.random() * 1.3;
    const pts = writhe(
      reshape(spine, from, to, bow),
      (0.16 + Math.random() * 0.16) * size
    );
    const d = smoothD(pts);
    const delay = Math.round(Math.random() * 70);
    paths.push(
      {
        d,
        layer: 'base',
        width: 0.075,
        grow: grow(delay),
        retract: retract(delay / 2)
      },
      {
        d,
        layer: 'mid',
        width: 0.042,
        grow: grow(delay),
        retract: retract(delay / 2)
      }
    );
  }

  let side = Math.random() < 0.5 ? 1 : -1;
  for (let i = 3; i < SAMPLES - 2; i += 2) {
    if (Math.random() < 0.2) continue;
    const t = i / SAMPLES;
    const p = main[i];
    const tan = unit(main[i - 1], main[i + 1]);
    const n = { x: -tan.y * side, y: tan.x * side };
    const len = (0.22 + Math.random() * 0.22) * size;
    const half = (0.035 + Math.random() * 0.025) * size;
    const hook = (Math.random() - 0.3) * 0.9 * len;
    const ctrl = add(add(p, n, 0.55 * len), tan, -0.2 * hook);
    const tip = add(add(p, n, len), tan, -hook);
    const l = add(p, tan, -half);
    const r = add(p, tan, half);
    const cl = add(ctrl, tan, -0.35 * half);
    const cr = add(ctrl, tan, 0.35 * half);
    const d = `M${l.x} ${l.y} Q${cl.x} ${cl.y} ${tip.x} ${tip.y} Q${cr.x} ${cr.y} ${r.x} ${r.y}Z`;
    const growDelay = Math.round(t * (growMs - THORN_MS));
    const retractDelay = Math.round((1 - t) * 0.8 * (retractMs - THORN_MS));
    const timing = {
      grow: [growDelay, THORN_MS] as [number, number],
      retract: [retractDelay, THORN_MS] as [number, number]
    };
    paths.push({ d, layer: 'thorn', width: 0.022, origin: p, ...timing });
    side = Math.random() < 0.7 ? -side : side;
  }

  return paths.sort(
    (x, y) => LAYER_ORDER.indexOf(x.layer) - LAYER_ORDER.indexOf(y.layer)
  );
};
