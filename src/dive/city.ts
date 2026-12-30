/**
 * The drowned port under the reef. It is never named or explained on screen: whoever knows, knows.
 * RULE: above the sea everything is whole and lived in. Below it, only living things are whole; whatever people
 * made is broken but still says what it was. No gold here: gold means "you can use this".
 * It starts dark and wakes with the layers. How: the `glow` number of a part (see WORLD_FRAG):
 *   CITY    small sea creatures living in the old clay lamps: they shine once the Light layer is on
 *   MARKET  the same in the market, pink: once the game is shipped
 *   KOLAM+t one stretch of the kolam's line, 0 <= t < 1: drawn in that order when the game ships
 */
import { BoxGeometry, CylinderGeometry, Euler, Vector3 } from 'three';
import { Kit, type P3 } from './kit';
import { KOLAM_AT, RUINS, WELLS, ground, rng } from './sim';
import { WORDS } from './words';

const CITY = 2, MARKET = 2.5, KOLAM = 3;
const BRICK = ['b9605f', 'a9545f', 'c67468', '9c4d62'], STONE = 'a99bd6', STONE2 = '9484c8', CLAY = 'bd6a58', CLAY2 = 'cf8069', OLD = '7a5560', SHINE = ['8ffbe6', 'ff9ad8'], CLOTH = ['c8506a', 'e8dcf2', '4aa79c'], CHALK = 'fff1e0', PIT = '2a2050';
/** Lights that also need a soft halo: x, y, z, 0 = city or 1 = market. Filled while the ruins are built. */
export const HALOS: [number, number, number, number][] = [];

type Floor = (x: number, z: number) => number;   // height of the ground under a spot, measured from the ruin's own middle
/** Courses of toy bricks with a bitten-off top. Every column goes down to the ground beneath it, and where the
 *  ledge has fallen away so has the wall: nothing may hang in the water. */
function wall(k: Kit, r: () => number, floor: Floor, len: number, high: number, top: (u: number) => number, gap?: [number, number, number]) {
  const bw = 0.13, bh = 0.06, d = 0.12, n = Math.round(len / bw);
  for (let i = 0; i < n; i++) {
    const x0 = (i + 0.5) * bw - len / 2, foot = Math.min(floor(x0 - bw / 2, 0), floor(x0 + bw / 2, 0), floor(x0, d / 2));
    if (foot < -0.32) continue;
    for (let j = Math.floor(foot / bh) - 1; j * bh < high; j++) {
      const x = x0 + (j % 2 ? 0.25 : -0.25) * bw, y = (j + 0.5) * bh;
      if (y > high * top(i / (n - 1)) + (r() - 0.5) * 0.05 || (gap && Math.abs(x - gap[0]) < gap[1] && y < gap[2])) continue;
      k.add(new BoxGeometry(bw * (0.82 + r() * 0.2), bh * (0.84 + r() * 0.12), d * (0.92 + r() * 0.16)), BRICK[Math.floor(r() * 4)], { at: [x, y + 0.01, (r() - 0.5) * 0.03], rot: [0, (r() - 0.5) * 0.24, (r() - 0.5) * 0.13], ao: 0 });
    }
  }
  rubble(k, r, floor, 5, len * 0.45, 0.2);
}
/** Fallen bricks lying about. */
function rubble(k: Kit, r: () => number, floor: Floor, n: number, w: number, z: number) {
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 2 * w, q = z + (r() - 0.5) * 0.14, y = floor(x, q); if (y > -0.3) k.add(new BoxGeometry(0.12, 0.054, 0.1), BRICK[Math.floor(r() * 4)], { at: [x, y + 0.02, q], rot: [r() * 0.5, r() * 6, r() * 0.5], ao: 0 }); }
}
const pillar = (k: Kit, x: number, y0: number, z: number, h: number, lean: number, capital: boolean) => {
  const at = (y: number): P3 => [x - Math.sin(lean) * y, y0 + Math.cos(lean) * y, z], rot: P3 = [0, 0, lean];
  k.box([0.17, 0.34, 0.17], STONE2, { at: [x, y0 - 0.1, z], r: 0.015 }).cyl(0.062, 0.052, h, STONE, { at: at(h / 2 + 0.05), rot, seg: 8 }).cyl(0.07, 0.07, 0.04, STONE2, { at: at(h * 0.45), rot, seg: 8 });
  if (capital) k.box([0.2, 0.06, 0.17], STONE2, { at: at(h + 0.07), rot, r: 0.015 });
};
const jar = (k: Kit, at: P3, s: number, rot: P3) => {   // the long storage jars divers still find off that coast
  const off = new Vector3(), e = new Euler(...rot), put = (y: number): P3 => { off.set(0, y * s, 0).applyEuler(e); return [at[0] + off.x, at[1] + off.y, at[2] + off.z]; };
  k.ball([0.09 * s, 0.15 * s, 0.09 * s], CLAY, { at: put(0.13), rot, seg: 10 }).cyl(0.045 * s, 0.05 * s, 0.07 * s, CLAY2, { at: put(0.29), rot, seg: 9 }).cyl(0.064 * s, 0.064 * s, 0.022 * s, CLAY, { at: put(0.325), rot, seg: 9 }).cyl(0.045 * s, 0.045 * s, 0.006 * s, PIT, { at: put(0.338), rot, seg: 9 });
};
/** A loose jar, centred. These hang in the water until Physics gives them weight (see stepCrates). */
export function buildJar() { const k = new Kit(); k.prop([0, 0, 0], () => jar(k, [0, -0.15, 0], 0.95, [0, 0, 0])); return k.build(); }
/** Curved bits of a broken jar. */
const shards = (k: Kit, r: () => number, floor: Floor, n: number, x: number, z: number) => { for (let i = 0; i < n; i++) { const a = x + (r() - 0.5) * 0.3, b = z + (r() - 0.5) * 0.24; k.add(new CylinderGeometry(0.085, 0.07, 0.08, 4, 1, true, 0, 1.5), i % 2 ? CLAY : CLAY2, { at: [a, floor(a, b) + 0.015, b], rot: [1.3 + r() * 0.5, r() * 6, 0], ao: 0 }); } };

type Light = (x: number, y: number, z: number, market?: boolean) => void;   // y above the ground there
type V2 = [number, number];
const inside = (p: V2, poly: V2[]) => { let on = false; poly.forEach(([x, y], i) => { const [a, b] = poly[(i + poly.length - 1) % poly.length]; if (y > p[1] !== b > p[1] && p[0] < ((a - x) * (p[1] - y)) / (b - y) + x) on = !on; }); return on; };
/** Break a shape in two along a crooked line from a to b (which must cross it once). */
function snap(poly: V2[], a: V2, b: V2, r: () => number): V2[][] {
  const side = (p: V2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), one: V2[] = [], two: V2[] = [], ends: V2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], u = side(p), w = side(q); (u > 0 ? one : two).push(p);
    if (u > 0 !== w > 0) { const t = u / (u - w), c: V2 = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; ends.push(c); one.push(c); two.push(c); }
  });
  if (ends.length !== 2) return [poly];
  const jag = [0.3, 0.68].map((t): V2 => [ends[0][0] + (ends[1][0] - ends[0][0]) * t + (r() - 0.5) * 0.07, ends[0][1] + (ends[1][1] - ends[0][1]) * t + (r() - 0.5) * 0.07]);
  return [one, two].map((h) => { const i = h.indexOf(ends[0]), next = h[(i + 1) % h.length] === ends[1]; const out = [...h]; out.splice(next ? i + 1 : i, 0, ...(next ? jag : [...jag].reverse())); return out; });
}
/** How each standing stone has fared: leaning back, tipped sideways, how deep it has sunk, how thick, and where it snapped. */
const STONES: { lean: number; tip: number; sink: number; thick: number; snap?: number }[] = [
  { lean: -0.28, tip: 0.13, sink: 0.03, thick: 0.09, snap: 0.09 }, { lean: -0.06, tip: -0.3, sink: 0.05, thick: 0.05 }, { lean: -0.5, tip: 0.17, sink: 0.0, thick: 0.1 },
  { lean: -0.16, tip: 0.38, sink: 0.06, thick: 0.06 }, { lean: -0.36, tip: -0.12, sink: 0.02, thick: 0.08 }, { lean: -0.2, tip: -0.2, sink: 0.04, thick: 0.07, snap: -0.1 },
];
/** i counts ruins of the same kind, so no two stalls are broken the same way and each stone gets its own word. */
const DRAW: Record<string, (k: Kit, r: () => number, light: Light, floor: Floor, i: number) => void> = {
  /** A corner of a house: one long wall, one short. */
  corner: (k, r, light, floor) => {
    wall(k, r, floor, 0.92, 0.5, (u) => 1 - 0.75 * u + 0.12 * Math.sin(u * 9));
    for (let i = 0; i < 4; i++) { const z = 0.12 + i * 0.12, f = floor(-0.4, z + 0.06); if (f > -0.3) for (let j = Math.floor(f / 0.06) - 1; j < 5 - i * 1.4; j++) k.add(new BoxGeometry(0.115, 0.054, 0.124), BRICK[(i * 3 + j + 8) % 4], { at: [-0.4, (j + 0.5) * 0.06 + 0.01, z + (((j % 2) + 2) % 2) * 0.05], ao: 0 }); }
    light(-0.1, 0, 0.16);
  },
  /** A house front with its doorway still standing. */
  front: (k, r, light, floor) => {
    wall(k, r, floor, 1.05, 0.62, (u) => (u < 0.72 ? 1 - 0.1 * Math.sin(u * 14) : 0.95 - (u - 0.72) * 2.4), [-0.12, 0.13, 0.4]);
    k.box([0.36, 0.05, 0.16], OLD, { at: [-0.12, 0.41, 0.005], rot: [0, 0, -0.13], r: 0.01 }); for (const s of [-1, 1]) k.box([0.04, 0.5, 0.15], OLD, { at: [-0.12 + s * 0.145, 0.16, 0.005], rot: [0, 0, s * 0.04], r: 0.01 });
    k.box([0.42, 0.07, 0.16], STONE, { at: [-0.12, floor(-0.12, 0.13) + 0.02, 0.13], rot: [0.06, 0.08, 0.04], r: 0.015 }); light(0.16, 0, 0.17); light(-0.4, 0, 0.16);
  },
  /** Three pillars of a hall: two still hold their beam, one gave up. */
  hall: (k, _r, light, floor) => {
    pillar(k, -0.36, 0, 0, 0.56, 0.05, true); pillar(k, 0.04, 0, 0, 0.56, -0.04, true); pillar(k, 0.42, floor(0.42, 0.02), 0.02, 0.24, 0.16, false);
    k.box([0.52, 0.08, 0.15], STONE, { at: [-0.16, 0.695, 0], rot: [0, 0, 0.03], r: 0.018 });
    k.cyl(0.052, 0.052, 0.3, STONE, { at: [0.3, floor(0.3, 0.2) + 0.04, 0.2], rot: [0, 0.5, Math.PI / 2 - 0.1], seg: 8 }); light(-0.16, 0, 0.12);
  },
  jars: (k, r, _light, floor) => { jar(k, [-0.12, floor(-0.12, 0) - 0.04, 0], 1.05, [0.1, 0, 0.2]); jar(k, [0.02, floor(0.02, 0.17) + 0.05, 0.17], 0.8, [0, 0.5, 1.45]); shards(k, r, floor, 5, 0.14, 0); },
  /** A small boat that broke its back when it hit the bottom: two halves, bare ribs between them. */
  boat: (k, r, _light, floor) => {
    const up = -Math.PI / 2, y = (x: number) => floor(x, 0);
    const half = (pts: [number, number][], x: number, roll: number, yaw: number, nose: number) => {
      const rot: P3 = [up + roll, nose, yaw], sc = (q: number) => pts.map(([a, b]): [number, number] => [a * q, b * q]);
      k.extrude(sc(0.86), 0.09, OLD, 0.02, { at: [x, y(x) + 0.03, 0], rot }).extrude(pts, 0.08, '8d6470', 0.015, { at: [x, y(x) + 0.12, 0], rot }).extrude(sc(0.84), 0.02, PIT, 0, { at: [x, y(x) + 0.172, 0.004], rot });
    };
    half([[-0.3, 0], [-0.14, -0.13], [0.06, -0.16], [0.11, -0.06], [0.04, 0.02], [0.12, 0.1], [0.05, 0.16], [-0.14, 0.13]], -0.27, 0.16, 0.06, -0.1);
    half([[-0.1, -0.15], [0.12, -0.13], [0.36, 0], [0.12, 0.13], [-0.06, 0.15], [0.0, 0.05], [-0.12, -0.02]], 0.24, -0.3, -0.2, 0.2);
    for (const [x, h] of [[-0.09, 0.2], [0.0, 0.26], [0.08, 0.14]]) for (const s of [-1, 1]) k.tube([[x, y(x), s * 0.03], [x, y(x) + 0.05, s * 0.12], [x + 0.01, y(x) + (s > 0 ? h * 0.6 : h), s * 0.16]], [0.014, 0.014, 0.009], OLD, 5);
    for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.22, z = 0.26 + r() * 0.1; k.box([0.2, 0.018, 0.045], i % 2 ? OLD : '8d6470', { at: [x, y(x) + 0.02, z], rot: [r() * 0.3, r() * 3, 0.1], r: 0.006 }); }
    k.cyl(0.018, 0.012, 0.36, OLD, { at: [-0.18, y(-0.18) + 0.28, 0], rot: [0.1, 0, 0.55], seg: 6 });
  },
  /** A slab of broken rock with one word cut into it. No two share an outline: the edge wanders round the word. */
  stone: (k, r, _light, floor, i) => {
    const word = WORDS[i], S = STONES[i], ys = word.flat().map((p) => p[1]), tall = (Math.max(...ys) - Math.min(...ys)) / 2, W = tall < 0.45 ? 0.31 : tall < 0.7 ? 0.24 : 0.19, H = W * tall, lift = 0.09 + H - S.sink;
    const m = () => 0.03 + r() * 0.1, n = 4 + Math.floor(r() * 3), pts: V2[] = [[-W - m(), -0.3], [W + m(), -0.32]];
    for (const v of [-0.4, 0.25]) pts.push([W + m() * 0.8, lift + H * v]);
    const slope = (r() - 0.5) * 0.12; for (let q = 0; q <= n; q++) { const u = 1 - (2 * q) / n; pts.push([u * (W + 0.02), lift + H + 0.03 + r() * 0.09 + slope * u]); }   // a ragged top that also slopes
    for (const v of [0.3, -0.45]) pts.push([-W - m() * 0.8, lift + H * v]);
    const halves = S.snap === undefined ? [pts] : snap(pts, [S.snap - 0.06, -1], [S.snap + 0.07, 1], r), e = new Euler(S.lean, 0, S.tip), v = new Vector3();
    halves.forEach((h, q) => {
      // The half that broke off has dropped and swung away from the other.
      const mid = h.reduce((a, b) => a + b[0], 0) / h.length, dir = Math.sign(mid - (S.snap ?? 0)), off = q > 0, an = off ? -dir * 0.17 : 0, move = ([x, y]: V2): V2 => (off ? [x * Math.cos(an) - y * Math.sin(an) + dir * 0.05, x * Math.sin(an) + y * Math.cos(an) - 0.035] : [x, y]);
      v.set(0, 0, off ? 0.03 : 0).applyEuler(e); k.extrude(h.map(move), S.thick, q ? STONE2 : STONE, 0.016, { at: [v.x, v.y, v.z], rot: [S.lean, 0, S.tip] });
      const face = S.thick / 2 + 0.02 + (off ? 0.03 : 0);   // dark grooves lying in the face read as cut, and cost no hole in the mesh
      for (const line of word) {   // each stroke in one piece, cut only where the stone itself broke
        let run: P3[] = []; const cut = () => { if (run.length > 1) k.tube(run, run.map(() => 0.0098), PIT, 5, { ao: 0 }); run = []; };
        for (const [px, py] of line) { const p: V2 = [px * W, py * W + lift]; if (halves.length > 1 && !inside(p, h)) { cut(); continue; } const [x, y] = move(p); v.set(x, y, face).applyEuler(e); run.push([v.x, v.y, v.z]); }
        cut();
      }
    });
    for (let q = 0; q < 3; q++) { const x = (r() - 0.5) * 0.7, z = 0.1 + r() * 0.14, y = floor(x, z), c = 0.03 + r() * 0.045; if (y > -0.25) k.lump([c, c * 0.6, c * 0.85], STONE2, 0, 0.2, r, { at: [x, y + 0.01, z], rot: [r(), r() * 6, 0], flat: true }); }
  },
  /** One stall of the market, each broken its own way: cloth torn, a post down, the counter split. */
  stall: (k, r, light, _floor, i) => {
    const cloth = CLOTH[[0, 2, 0][i]], gone = [[4], [1, 2], [0, 5, 3]][i], sink = [0.05, -0.07, 0.1][i];
    [[-1, -0.14], [1, -0.14], [-1, 0.16], [1, 0.16]].forEach(([s, z], q) => {
      const down = q === [3, 2, 1][i], h = down ? 0.24 : 0.66 + (z < 0 ? 0.1 : 0); k.cyl(0.018, 0.014, h, OLD, { at: [s * 0.25, h / 2 - 0.1, z], rot: [0.05 * s, 0, s * 0.06 + sink], seg: 6 });
      if (down) k.cyl(0.016, 0.013, 0.42, OLD, { at: [s * 0.1, 0.03, 0.34], rot: [0, 0.5 * s, 1.5], seg: 6 });
    });
    k.box([0.27, 0.2, 0.14], OLD, { at: [-0.13, 0.05, 0.13], rot: [0, 0, 0.09], r: 0.015 }).box([0.3, 0.03, 0.2], STONE, { at: [-0.14, 0.165, 0.13], rot: [0, 0, 0.09], r: 0.01 });
    k.box([0.22, 0.03, 0.19], STONE, { at: [0.15, 0.08, 0.16], rot: [0.12, 0.1, -0.5], r: 0.01 }).box([0.18, 0.12, 0.12], OLD, { at: [0.18, 0.01, 0.1], rot: [0, 0, -0.2], r: 0.012 });
    for (let j = 0; j < 6; j++) if (!gone.includes(j)) {
      const u = (j + 0.5) / 6, low = [3, 1, 2][i] === j ? 0.16 : 0, sag = 0.06 * Math.sin(u * Math.PI) + sink * (u - 0.5) + low;
      k.box([0.098, 0.018, 0.42 - r() * 0.16], j % 2 ? cloth : CLOTH[1], { at: [(u - 0.5) * 0.6, 0.57 - sag, 0.02 - r() * 0.04], rot: [0.26 + low * 3, 0, (0.5 - u) * -0.3 + (r() - 0.5) * 0.12], r: 0.006, sway: 0.05 });
    }
    k.ball([0.045, 0.04, 0.045], CLAY, { at: [-0.18, 0.21, 0.13], seg: 8 }).ball([0.045, 0.04, 0.045], CLOTH[2], { at: [0.26, 0.02, 0.3], seg: 8 });
    light(-0.06, 0.2, 0.15, true); light(0.32, 0.01, 0.26, true);
  },
};

/** A well of stacked clay rings. */
const well = (k: Kit) => {
  for (let i = 0; i < 4; i++) k.cyl(0.165, 0.165, 0.072, i % 2 ? CLAY : CLAY2, { at: [0.008 * Math.sin(i * 4), -0.06 + i * 0.08, 0.008 * Math.cos(i * 3)], seg: 18 }).cyl(0.176, 0.176, 0.018, CLAY, { at: [0, -0.02 + i * 0.08, 0], seg: 18 });
  k.cyl(0.125, 0.125, 0.012, PIT, { at: [0, 0.228, 0], seg: 16, ao: 0 });
  // the top ring is broken: only an arc of it is left
  k.add(new CylinderGeometry(0.166, 0.166, 0.09, 12, 1, false, 0.6, 3.4), CLAY2, { at: [0, 0.262, 0], ao: 0 }).add(new CylinderGeometry(0.13, 0.12, 0.092, 12, 1, false, 0.6, 3.4), PIT, { at: [0, 0.263, 0], ao: 0 });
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
/** The floor someone drew on. It cracked like dried mud, not along a grid: the corners wander, every edge has a kink,
 *  some pieces snapped again, and each has slid, turned, sunk and tipped on its own. The line is cut by whatever cut the floor.
 *  Pieces lean toward us on the whole: a flat drawing is only a thin line from down there. */
function* court(k: Kit, r: () => number) {
  const [cx, cz] = KOLAM_AT, R = 0.15, T = 2 * R, j2 = (a: number): V2 => [(r() - 0.5) * a, (r() - 0.5) * a], all = LOOPS.map((l) => round(l, 14)), n = all.flat().length, bits: [V2, V2, number][] = [];
  for (const l of all) l.forEach((p, i) => { const q = l[(i + 1) % l.length]; bits.push([[p[0] * R, p[1] * R], [q[0] * R, q[1] * R], bits.length / n]); });
  const node = Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (_, j): V2 => { const [a, b] = j2(0.17); return [(i - 1.5) * T + a, (j - 1.5) * T + b]; }));
  const kinks = new Map<string, V2>(), kink = (a: V2, b: V2) => { const id = [a, b].map(String).sort().join(); if (!kinks.has(id)) { const [u, w] = j2(0.1); kinks.set(id, [(a[0] + b[0]) / 2 + u, (a[1] + b[1]) / 2 + w]); } return kinks.get(id)!; };   // shared by both neighbours, so the pieces once fitted
  const pieces: V2[][] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const c = [node[i][j], node[i + 1][j], node[i + 1][j + 1], node[i][j + 1]], poly = c.flatMap((p, q) => [p, kink(p, c[(q + 1) % 4])]), mx = (i - 1) * T, mz = (j - 1) * T, a = r() * 3.1, d = 0.05 * (r() < 0.5 ? -1 : 1);
    // Five of the nine broke again, off centre so the dot survives on one half.
    pieces.push(...([0, 2, 3, 5, 7].includes(i * 3 + j) ? snap(poly, [mx + d - Math.cos(a), mz + d - Math.sin(a)], [mx + d + Math.cos(a), mz + d + Math.sin(a)], r) : [poly]));
  }
  for (const [i, poly] of pieces.entries()) {
    yield; const mx = poly.reduce((a, p) => a + p[0], 0) / poly.length, mz = poly.reduce((a, p) => a + p[1], 0) / poly.length, far = Math.min(1, Math.hypot(mx, mz) / 0.4), slip = 0.03 + 0.1 * far * r(), an = r() * 6.3;
    const x = cx + mx * 1.1 + Math.cos(an) * slip, z = cz + mz * 0.98 + Math.sin(an) * slip * 0.5;
    k.prop([x, ground(x, z) + 0.02 + r() * 0.06, z], () => {
      const thick = 0.05 + r() * 0.06, top = 0.012;
      k.extrude(poly.map(([a, b]): V2 => [(a - mx) * 0.96, -(b - mz) * 0.96]), thick, i % 3 ? STONE : STONE2, 0.008, { at: [0, -thick / 2, 0], rot: [-Math.PI / 2, 0, 0] });
      for (const p of [-2, 0, 2]) for (const q of [-2, 0, 2]) if (inside([p * R, q * R], poly)) k.cyl(0.022, 0.022, 0.04, CHALK, { at: [p * R - mx, top - 0.014, q * R - mz], seg: 8, ao: 0 });
      for (const [p, q, t] of bits) {
        if (!inside(p, poly) || !inside(q, poly) || Math.sin(t * 61) > 0.95) continue;   // on another piece, or worn away
        k.tube([[p[0] - mx, top, p[1] - mz], [q[0] - mx, top, q[1] - mz]], [0.013, 0.013], CHALK, 5, { glow: KOLAM + t * 0.9, ao: 0 });
      }
    }, { tilt: [0.24 + (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4], yaw: (r() - 0.5) * (0.2 + 0.5 * far) });
  }
}

export function* city(k: Kit) {
  const r = rng(61), count: Record<string, number> = {}; HALOS.length = 0;
  for (const [kind, x, z, yaw, s] of RUINS) {
    yield;
    const c: P3 = [x, ground(x, z), z], cs = Math.cos(yaw), sn = Math.sin(yaw), world = (a: number, b: number): [number, number] => [x + (a * cs + b * sn) * s, z + (b * cs - a * sn) * s];
    const floor: Floor = (a, b) => (ground(...world(a, b)) - c[1]) / s;
    const light: Light = (lx, ly, lz, market = false) => {
      const y = floor(lx, lz) + ly; if (y < -0.3) return;   // that bit of ledge is gone
      k.cyl(0.032, 0.05, 0.03, CLAY2, { at: [lx, y + 0.01, lz], rot: [0.12, 0, 0.1], seg: 9 });
      for (const [a, b, h] of [[0, 0, 0.052], [0.024, 0.012, 0.036], [-0.022, 0.014, 0.04], [0.004, -0.024, 0.034]]) k.ball([0.016, 0.02, 0.016], SHINE[+market], { at: [lx + a, y + h, lz + b], seg: 7, ao: 0, glow: market ? MARKET : CITY });
      HALOS.push([world(lx, lz)[0], c[1] + (y + 0.045) * s, world(lx, lz)[1], +market]);
    };
    const i = count[kind] ?? 0; count[kind] = i + 1;
    k.prop(c, () => DRAW[kind](k, r, light, floor, i), { yaw, scale: s });
  }
  for (const [x, z] of WELLS) k.prop([x, ground(x, z), z], () => well(k));
  yield* court(k, r);
}
