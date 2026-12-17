import { BufferGeometry, Float32BufferAttribute } from "three";

export type Point = [number, number, number];
export type Ring = [x: number, y: number, z: number, width: number, depth: number];
const { sin, cos, PI } = Math;
export const joints = { body: 0, head: 1, left: 2, right: 3, tail: 4, paws: 5 } as const;
export const coat = {
  body: 0,
  head: 1,
  ear: 2,
  eye: 3,
  muzzle: 4,
  nose: 5,
  ruff: 6,
  arm: 7,
  sole: 8,
  crumb: 9,
  tail: 10,
  wick: 11,
  tuft: 12,
  ivory: 13,
  ink: 14,
  leaf: 15,
  acorn: 16,
  cap: 17,
  moth: 18,
  stone: 19,
  water: 20,
  fin: 21,
  feather: 22,
  gold: 23,
  cloud: 24,
  membrane: 25,
  bands: 26,
  skin: 27,
  inner: 28,
  pink: 29,
  glow: 30,
  pool: 31,
  shell: 32,
  throat: 33,
  turtleFoot: 34,
  toe: 35,
  bill: 36,
  patagium: 37,
  pinna: 38,
  mitten: 39,
  plume: 40,
} as const;

// Each ring is a cross section through the volume. Closed poles share one vertex.
// The local coordinates stay attached to the coat when the joint moves.
// Interpolate the authored sections only for the large offline portrait.
// Evaluate at the original knots for all interactive views.
export function section(rings: Ring[], t: number): Ring {
  const f = t * (rings.length - 1);
  const i = Math.floor(f),
    u = f - i;
  const b = rings[i]!;
  if (u < 0.0001) return b;
  const a = rings[i - 1] ?? b,
    c = rings[i + 1]!,
    d = rings[i + 2] ?? c;
  return b.map((p, k) => {
    const q = c[k]!,
      m = (q - a[k]!) * 0.5,
      n = (d[k]! - p) * 0.5;
    return p + u * (m + u * (3 * (q - p) - 2 * m - n + u * (2 * (p - q) + m + n)));
  }) as Ring;
}

export function sculpt(marketing = false) {
  const vertices: number[] = [],
    paint: number[] = [],
    parts: number[] = [],
    indices: number[] = [];
  function surface(
    joint: number,
    part: number,
    sides: number,
    height: number,
    point: (x: number, y: number, z: number, angle: number) => Point,
    side = 1
  ) {
    if (marketing && part !== coat.tuft && sides > 3) {
      sides *= 4;
      height *= 4;
    }
    let last = 0;
    for (let row = 0; row <= height; row++) {
      const start = vertices.length / 3,
        t = row / height;
      const pole = row === 0 || row === height;
      for (let i = 0; i < (pole ? 1 : sides); i++) {
        const a = (i / sides) * PI * 2;
        const [x, y, z] = point(sin(a), t, cos(a), a);
        vertices.push(x, y, z);
        paint.push(pole ? 0 : sin(a), t, pole ? 0 : cos(a));
        parts.push(part, joint, side);
      }
      if (row > 0) {
        for (let k = 0; k < sides; k++) {
          const i = side > 0 ? k : (sides - k) % sides,
            j = (i + sides + side) % sides;
          if (row > 1) indices.push(last + i, last + j, pole ? start : start + i);
          if (!pole) indices.push(row === 1 ? last : last + j, start + j, start + i);
        }
      }
      last = start;
    }
  }

  function loft(joint: number, part: number, sides: number, rings: Ring[], side = 1) {
    surface(
      joint,
      part,
      sides,
      rings.length - 1,
      (u, t, v) => {
        const [x, y, z, w, d] = section(rings, t);
        return [side * (x + w * u), y, z + d * v];
      },
      side
    );
  }

  function oval(
    joint: number,
    part: number,
    center: Point,
    radii: Point,
    sides: number,
    rows: number,
    side = 1,
    tilt = 0,
    yaw = 0,
    taper = 0
  ) {
    surface(
      joint,
      part,
      sides,
      rows,
      (u, t, v) => {
        const h = -cos(t * PI),
          width = sin(t * PI) * (1 - h * taper);
        const x = radii[0] * u * width,
          y = radii[1] * h,
          z = radii[2] * v * width;
        const dx = x * cos(tilt) - y * sin(tilt);
        return [
          side * (center[0] + dx * cos(yaw) + z * sin(yaw)),
          center[1] + y * cos(tilt) + x * sin(tilt),
          center[2] + z * cos(yaw) - dx * sin(yaw),
        ];
      },
      side
    );
  }

  // Sweep a tapered volume along a quadratic curve. In cross section u runs across
  // the blade, v gives it depth. Both stay attached to its joint through the turn.
  function blade(
    joint: number,
    part: number,
    root: Point,
    bend: Point,
    tip: Point,
    radius: number,
    depth: number,
    side = 1,
    sides = 6,
    rows = 6,
    taper = 0
  ) {
    surface(
      joint,
      part,
      sides,
      rows,
      (u, t, v) => {
        const a = 1 - t;
        const at = (i: 0 | 1 | 2) => a * a * root[i] + 2 * a * t * bend[i] + t * t * tip[i];
        const dx = a * (bend[0] - root[0]) + t * (tip[0] - bend[0]);
        const dy = a * (bend[1] - root[1]) + t * (tip[1] - bend[1]);
        const width = Math.pow(Math.max(0, sin(PI * t)), 0.66) * (1 + taper * (t - 0.5));
        const cross = (u * width * radius) / Math.max(0.001, Math.hypot(dx, dy));
        return [side * (at(0) + dy * cross), at(1) - dx * cross, at(2) + v * width * depth];
      },
      side
    );
  }

  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("strand", new Float32BufferAttribute(paint, 3));
    geometry.setAttribute("part", new Float32BufferAttribute(parts, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  return { surface, loft, oval, blade, finish };
}

export type Sculpt = ReturnType<typeof sculpt>;
