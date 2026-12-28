/**
 * The drowned port under the reef. It is never named or explained on screen: whoever knows, knows.
 * It starts dark and wakes with the layers. How dark: the `glow` number of a part (see WORLD_FRAG):
 *   CITY    an oil lamp: burns once the Light layer is on
 *   MARKET  a stall lamp: burns once the game is shipped
 *   KOLAM+t one stretch of the kolam's line, 0 <= t < 1: drawn in that order when the game ships
 * RULE: no gold here. Gold means "you can use this": the sub, the lights, the machine.
 */
import { BoxGeometry, Euler, Vector3 } from 'three';
import type { Kit, P3 } from './kit';
import { KOLAM_AT, RUINS, WELLS, ground, rng } from './sim';

const CITY = 2, MARKET = 2.5, KOLAM = 3;
const BRICK = ['b9605f', 'a9545f', 'c67468', '9c4d62'], STONE = 'a99bd6', STONE2 = '9484c8', CLAY = 'bd6a58', CLAY2 = 'cf8069', OLD = '7a5560', FLAME = 'ffb066', CLOTH = ['c8506a', 'e8dcf2', '4aa79c'], CHALK = 'fff1e0', PIT = '2a2050';
/** Lamps that also need a soft halo: x, y, z, 0 = city or 1 = market. Filled while the ruins are built. */
export const HALOS: [number, number, number, number][] = [];

/** Courses of toy bricks with a bitten-off top. `top(u)`: how much of the full height stands at u (0..1). */
function wall(k: Kit, r: () => number, len: number, high: number, top: (u: number) => number, gap?: [number, number, number]) {
  const bw = 0.13, bh = 0.06, d = 0.12, n = Math.round(len / bw);
  k.add(new BoxGeometry(len + 0.05, 0.4, d + 0.05), STONE2, { at: [0, -0.19, 0], flat: true, ao: 0 });   // footing, deep enough for a sloping ledge
  for (let j = 0; j * bh < high; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5 + (j % 2 ? 0.25 : -0.25)) * bw - len / 2, y = (j + 0.5) * bh;
    if (y > high * top(i / (n - 1)) + (r() - 0.5) * 0.05 || (gap && Math.abs(x - gap[0]) < gap[1] && y < gap[2])) continue;
    k.add(new BoxGeometry(bw * 0.95, bh * 0.9, d * (0.92 + r() * 0.16)), BRICK[Math.floor(r() * 4)], { at: [x, y + 0.01, 0], rot: [0, (r() - 0.5) * 0.1, (r() - 0.5) * 0.05], ao: 0 });
  }
}
const pillar = (k: Kit, x: number, z: number, h: number, lean: number, capital: boolean) => {
  const at = (y: number): P3 => [x - Math.sin(lean) * y, Math.cos(lean) * y, z], rot: P3 = [0, 0, lean];
  k.box([0.17, 0.34, 0.17], STONE2, { at: [x, -0.1, z], r: 0.015 }).cyl(0.062, 0.052, h, STONE, { at: at(h / 2 + 0.05), rot, seg: 8 }).cyl(0.07, 0.07, 0.04, STONE2, { at: at(h * 0.45), rot, seg: 8 });
  if (capital) k.box([0.2, 0.06, 0.17], STONE2, { at: at(h + 0.07), rot, r: 0.015 });
};
const jar = (k: Kit, at: P3, s: number, rot: P3, sway = 0) => {   // the long storage jars divers still find off that coast
  const off = new Vector3(), e = new Euler(...rot), put = (y: number): P3 => { off.set(0, y * s, 0).applyEuler(e); return [at[0] + off.x, at[1] + off.y, at[2] + off.z]; };
  k.ball([0.09 * s, 0.15 * s, 0.09 * s], CLAY, { at: put(0.13), rot, seg: 10, sway }).cyl(0.045 * s, 0.05 * s, 0.07 * s, CLAY2, { at: put(0.29), rot, seg: 9, sway }).cyl(0.064 * s, 0.064 * s, 0.022 * s, CLAY, { at: put(0.325), rot, seg: 9, sway }).cyl(0.045 * s, 0.045 * s, 0.006 * s, PIT, { at: put(0.338), rot, seg: 9, sway });
};

const DRAW: Record<string, (k: Kit, r: () => number, lamp: (x: number, y: number, z: number, market?: boolean) => void) => void> = {
  /** A corner of a house: one long wall, one short, and a lamp on the broken end. */
  corner: (k, r, lamp) => {
    wall(k, r, 0.92, 0.5, (u) => 1 - 0.75 * u + 0.12 * Math.sin(u * 9));
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4 - j * 0.7; i++) k.add(new BoxGeometry(0.115, 0.054, 0.124), BRICK[(i * 3 + j) % 4], { at: [-0.4, (j + 0.5) * 0.06 + 0.01, 0.12 + (i + (j % 2) * 0.4) * 0.12], ao: 0 });
    lamp(0.3, 0.17, 0);
  },
  /** A house front with its doorway still standing. */
  front: (k, r, lamp) => {
    wall(k, r, 1.05, 0.62, (u) => (u < 0.72 ? 1 - 0.1 * Math.sin(u * 14) : 0.95 - (u - 0.72) * 2.4), [-0.12, 0.13, 0.4]);
    k.box([0.36, 0.05, 0.16], OLD, { at: [-0.12, 0.42, 0.005], rot: [0, 0, 0.05], r: 0.01 }); for (const s of [-1, 1]) k.box([0.04, 0.42, 0.15], OLD, { at: [-0.12 + s * 0.145, 0.2, 0.005], r: 0.01 });
    k.box([0.42, 0.07, 0.16], STONE, { at: [-0.12, 0.01, 0.13], r: 0.015 }); lamp(0.12, 0.05, 0.14); lamp(-0.37, 0.05, 0.14);
  },
  /** Three pillars of a hall: two still hold their beam, one gave up. */
  hall: (k, _r, lamp) => {
    pillar(k, -0.36, 0, 0.56, 0.04, true); pillar(k, 0.04, 0, 0.56, -0.03, true); pillar(k, 0.42, 0.02, 0.26, 0.12, false);
    k.box([0.56, 0.08, 0.15], STONE, { at: [-0.17, 0.695, 0], rot: [0, 0, 0.025], r: 0.018 });
    k.cyl(0.052, 0.052, 0.3, STONE, { at: [0.34, 0.05, 0.2], rot: [0, 0.5, Math.PI / 2 - 0.1], seg: 8 }); lamp(-0.16, 0.04, 0.1);
  },
  jars: (k) => { jar(k, [-0.12, -0.03, 0], 1.05, [0.1, 0, 0.12], 0.07); jar(k, [0.09, -0.04, -0.05], 0.85, [-0.08, 0, -0.16], 0.09); jar(k, [0.0, 0.05, 0.16], 0.8, [0, 0.5, 1.45]); },
  /** A small boat that went down with the harbour, its planks opening. */
  boat: (k) => {
    const plan = (s: number): [number, number][] => [[-0.5 * s, 0], [-0.28 * s, -0.13 * s], [0.1 * s, -0.16 * s], [0.52 * s, 0], [0.1 * s, 0.16 * s], [-0.28 * s, 0.13 * s]], up: P3 = [-Math.PI / 2, 0, 0];
    k.extrude(plan(0.8), 0.08, OLD, 0.02, { at: [0, 0.02, 0], rot: up, sway: 0.05 }).extrude(plan(1), 0.07, '8d6470', 0.015, { at: [0, 0.11, 0], rot: up, sway: 0.05 }).extrude(plan(0.8), 0.02, PIT, 0, { at: [0, 0.155, 0], rot: up, sway: 0.05 });
    for (const x of [-0.2, 0.0, 0.2]) k.box([0.03, 0.03, 0.27 - Math.abs(x) * 0.4], '8d6470', { at: [x, 0.17, 0], r: 0.008, sway: 0.05 }); k.cyl(0.018, 0.012, 0.42, OLD, { at: [0.06, 0.34, 0], rot: [0, 0, 0.4], seg: 6, sway: 0.05 });
  },
  /** A standing stone. The words go on its face: see `carve`. */
  stone: (k, r) => {
    k.extrude([[-0.17, -0.25], [0.17, -0.25], [0.185, 0.3], [0.13, 0.46], [0.05, 0.42], [-0.04, 0.52], [-0.15, 0.47], [-0.18, 0.2]], 0.07, STONE, 0.02, { rot: [-0.1, 0, (r() - 0.5) * 0.22] });
  },
  /** One stall of the night market: a counter, a sagging cloth and lamps on a string. */
  stall: (k, r, lamp) => {
    const cloth = CLOTH[Math.floor(r() * 2.99)];
    for (const s of [-1, 1]) for (const z of [-0.14, 0.16]) k.cyl(0.016, 0.014, 0.62 + (z < 0 ? 0.1 : 0), OLD, { at: [s * 0.25, 0.2, z], rot: [0, 0, s * 0.04], seg: 6 });
    k.box([0.5, 0.2, 0.15], OLD, { at: [0, 0.07, 0.13], r: 0.015 }).box([0.56, 0.03, 0.2], STONE, { at: [0, 0.185, 0.13], r: 0.01 });
    for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, sag = 0.045 * Math.sin(u * Math.PI); k.box([0.1, 0.018, 0.42], i % 2 ? cloth : CLOTH[1], { at: [(u - 0.5) * 0.6, 0.555 - sag, 0.02], rot: [0.26, 0, (0.5 - u) * -0.3], r: 0.006, sway: 0.03 }); }
    for (const [x, c] of [[-0.15, CLAY], [-0.02, CLOTH[2]], [0.13, CLAY2]] as [number, string][]) k.ball([0.045, 0.04, 0.045], c, { at: [x, 0.23, 0.13], seg: 8 });
    lamp(-0.18, 0.4, 0.2, true); lamp(0.18, 0.4, 0.2, true);
  },
};

/** A well of stacked clay rings. */
const well = (k: Kit) => {
  for (let i = 0; i < 4; i++) k.cyl(0.165, 0.165, 0.072, i % 2 ? CLAY : CLAY2, { at: [0.008 * Math.sin(i * 4), -0.06 + i * 0.08, 0.008 * Math.cos(i * 3)], seg: 18 }).cyl(0.176, 0.176, 0.018, CLAY, { at: [0, -0.02 + i * 0.08, 0], seg: 18 });
  k.cyl(0.125, 0.125, 0.012, PIT, { at: [0, 0.228, 0], seg: 16, ao: 0 });
};

/** A knot kolam on a 3 x 3 grid of dots (at -2, 0, 2): lines run at 45 degrees midway between the dots and
 *  turn back round the outer ones. That rule closes into three loops: two diagonals and the diamond that ties them. */
const LOOPS: [number, number][][] = [
  [[-1, -2], [0, -1], [1, 0], [2, 1], [3, 2], [2.8, 2.8], [2, 3], [1, 2], [0, 1], [-1, 0], [-2, -1], [-3, -2], [-2.8, -2.8], [-2, -3]],
  [[1, -2], [2, -1], [3, 0], [2, 1], [1, 2], [0, 3], [-1, 2], [-2, 1], [-3, 0], [-2, -1], [-1, -2], [0, -3]],
];
LOOPS.push(LOOPS[0].map(([x, y]) => [-x, y]));
/** Rounded path through a closed list of points. */
const round = (p: [number, number][], per: number) => p.flatMap((_, i) => { const [a, b, c, d] = [-1, 0, 1, 2].map((n) => p[(i + n + p.length) % p.length]); return Array.from({ length: per }, (_, j) => { const t = j / per; return [0, 1].map((q) => b[q] + 0.5 * t * (c[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q])))); }); });
/** A paved court that slid and tipped toward us, with the dots someone left on it. Tilted because a flat drawing is a thin line from down there. */
function court(k: Kit) {
  const [x, z] = KOLAM_AT, R = 0.138, T = 0.24;
  k.prop([x, ground(x, z) + 0.17, z], () => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.box([T - 0.007, 0.12, T - 0.007], (i + j) % 2 ? STONE : STONE2, { at: [(i - 1.5) * T, -0.06 - 0.006 * ((i * 3 + j) % 3), (j - 1.5) * T], r: 0.018 });
    for (const a of [-2, 0, 2]) for (const b of [-2, 0, 2]) k.cyl(0.02, 0.02, 0.012, CHALK, { at: [a * R, 0.006, b * R], seg: 8, ao: 0 });
    const all = LOOPS.map((l) => round(l, 4)), n = all.flat().length; let i = 0;
    for (const l of all) l.forEach((p, j) => { const q = l[(j + 1) % l.length]; k.tube([[p[0] * R, 0.012, p[1] * R], [q[0] * R, 0.012, q[1] * R]], [0.012, 0.012], CHALK, 5, { glow: KOLAM + (i++ / n) * 0.9, ao: 0 }); });
  }, { tilt: [0.42, 0.12, 0.03] });
}

export function city(k: Kit) {
  const r = rng(61); HALOS.length = 0;
  RUINS.forEach(([kind, x, z, yaw, s]) => {
    const c: P3 = [x, ground(x, z), z];
    const lamp = (lx: number, ly: number, lz: number, market = false) => {
      k.cyl(0.03, 0.042, 0.022, CLAY2, { at: [lx, ly, lz], seg: 9 }).ball([0.021, 0.036, 0.021], FLAME, { at: [lx, ly + 0.038, lz], seg: 8, ao: 0, glow: market ? MARKET : CITY });
      HALOS.push([c[0] + (lx * Math.cos(yaw) + lz * Math.sin(yaw)) * s, c[1] + (ly + 0.04) * s, c[2] + (lz * Math.cos(yaw) - lx * Math.sin(yaw)) * s, +market]);
    };
    k.prop(c, () => DRAW[kind](k, r, lamp), { yaw, scale: s });
  });
  for (const [x, z] of WELLS) k.prop([x, ground(x, z), z], () => well(k));
  court(k);
}
