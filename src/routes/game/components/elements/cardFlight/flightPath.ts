export type Point = { x: number; y: number };
export type Box = { left: number; top: number; width: number; height: number };
export type Cubic = [Point, Point, Point, Point];

export const boxCenter = (b: Box): Point => ({
  x: b.left + b.width / 2,
  y: b.top + b.height / 2
});

export const cubicPoint = ([a, b, c, d]: Cubic, t: number): Point => {
  const u = 1 - t;
  const k0 = u * u * u;
  const k1 = 3 * u * u * t;
  const k2 = 3 * u * t * t;
  const k3 = t * t * t;
  return {
    x: k0 * a.x + k1 * b.x + k2 * c.x + k3 * d.x,
    y: k0 * a.y + k1 * b.y + k2 * c.y + k3 * d.y
  };
};

export const cubicPathD = ([a, b, c, d]: Cubic): string =>
  `M${a.x} ${a.y} C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;

export const flightKeyframes = (
  path: Cubic,
  from: Box,
  to: Box,
  steps = 18,
  lift = 0.22
): Keyframe[] => {
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = cubicPoint(path, t);
    const w = from.width + (to.width - from.width) * t;
    const h = from.height + (to.height - from.height) * t;
    const s = 1 + lift * Math.sin(Math.PI * t);
    frames.push({
      offset: t,
      width: `${w}px`,
      height: `${h}px`,
      transform: `translate(${p.x - w / 2}px, ${p.y - h / 2}px) scale(${s})`
    });
  }
  return frames;
};
