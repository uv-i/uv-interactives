/** Builds the block, island, reef, cabinet, sub and small life. Pure geometry. */
import { RUST, ragged } from './submarine';
import { Box3, BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
import { breathe, calm } from './calm';
import { city } from './city';
import { shipwreck } from './shipwreck';
import { CORALS } from './coral';
import { fossils } from './fossils';
import { Kit, type P3 } from './kit';
import { PAL } from './palette';
import { BOTTOM, CABINET, GUARD, HALF, HOUSE, KOLAM_AT, LIGHTHOUSE, PATH, PLANE_Z, RUINS, SHIP, WELLS, clamp, smooth, toPath, ground, broken, rng } from './sim';

const c1 = new Color(), c2 = new Color(), c3 = new Color();

/** Sand by depth: x = height, then its colour. Sun-warm on the beach, cooler and darker on every ledge down. */
const SAND = ([[0.15, 'ffe0bd'], [-0.25, 'fbd3c9'], [-1.4, 'f6cfe4'], [-3.0, 'e0bcee'], [-4.6, 'cfb0ea'], [-5.3, 'b9a2e8']] as [number, string][]).map(([y, c]) => [y, new Color('#' + c)] as const);
const COARSE = new Color('#935c94'), SILT = new Color('#6676d2'), DRIFT = new Color('#fff0dc');
/** why: baked into the corners, not worked out in the shader, so a varied floor draws exactly as fast as a plain one. */
function sandAt(x: number, y: number, z: number, out: Color) {
  let i = 0; while (i < SAND.length - 2 && y < SAND[i + 1][0]) i++;
  out.lerpColors(SAND[i][1], SAND[i + 1][1], clamp((SAND[i][0] - y) / (SAND[i][0] - SAND[i + 1][0]), 0, 1));
  // Distance from land: how much higher the ground stands a short way back toward the island. Rubble gathers at the foot of a cliff.
  const foot = Math.max(ground(x - 0.13, z - 0.13) - y, 0.6 * (ground(x - 0.28, z - 0.28) - y)), away = Math.hypot(x + HALF, z + HALF) / (2 * HALF);
  out.lerp(COARSE, 0.62 * smooth(0.12, 0.9, foot));
  out.lerp(SILT, 0.72 * smooth(0.98, 1.36, away + 0.05 * Math.sin(x * 2.1 - z * 1.3)));   // far out: fine blue silt
  const heap = Math.sin(x * 2.3 + 1.2 * Math.sin(z * 1.7)) * Math.sin(z * 2.6 + 1.1 * Math.sin(x * 1.4 + 2));   // pale drifts and dark hollows, never in rows
  out.lerp(heap > 0 ? DRIFT : COARSE, heap > 0 ? 0.8 * smooth(0.12, 0.8, heap) : 0.5 * smooth(0.15, 0.85, -heap));
  return out;
}

/** Dry land follows its broken edge in (see `broken`): how far toward the middle a point of it moves. */
const inland = (x: number, z: number) => {
  const t = Math.max(Math.abs(x), Math.abs(z)) / HALF || 1, ex = x / t, ez = z / t, y = ground(ex, ez); if (y <= 0.02) return 1;
  const [bx, , bz] = broken(ex, y, ez); return 1 - (1 - Math.hypot(bx, bz) / Math.hypot(ex, ez)) * t ** 2.5;
};
function* terrain(k: Kit) {
  const n = 46, P: Vector3[][] = [], r = rng(7);
  for (let j = 0; j <= n; j++) {
    yield; P.push([]);
    for (let i = 0; i <= n; i++) {
      const edge = i === 0 || j === 0 || i === n || j === n, cell = (2 * HALF) / n;
      // Nudged off the grid so the facets look carved, not computed.
      const x = -HALF + i * cell + (edge ? 0 : (r() - 0.5) * cell * 0.7), z = -HALF + j * cell + (edge ? 0 : (r() - 0.5) * cell * 0.7);
      const pull = inland(x, z);
      P[j].push(new Vector3(x * pull, ground(x, z), z * pull));
    }
  }
  const pos: number[] = [], col: number[] = [], a = new Vector3(), b = new Vector3();
  const snow = new Color('#' + PAL.wall), rock = c1.set('#' + PAL.rock).clone(), sand = c2, seen = new Map<Vector3, Color>(), grass = c3.set('#' + PAL.grass).clone();
  const tri = (p: Vector3, q: Vector3, s: Vector3) => {
    const ny = a.subVectors(q, p).cross(b.subVectors(s, p)).normalize().y, y = (p.y + q.y + s.y) / 3;
    const c = y > 1.75 + 0.12 * Math.sin(p.x * 9 + p.z * 7) ? snow : ny > 0.8 || (y > 0.75 && ny > 0.5) ? (y > 0.6 ? grass : sand) : rock, shade = 0.94 + r() * 0.1;
    for (const t of [p, q, s]) {
      if (c === sand) { let own = seen.get(t); if (!own) seen.set(t, own = sandAt(t.x, t.y, t.z, new Color())); sand.copy(own); }   // six triangles share a corner: work it out once
      pos.push(t.x, t.y, t.z); col.push(c.r * shade, c.g * shade, c.b * shade);
    }
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!i) yield;
    const A = P[j][i], B = P[j][i + 1], C = P[j + 1][i + 1], D = P[j + 1][i];
    if ((i + j) % 2) { tri(A, D, B); tri(B, D, C); } else { tri(A, D, C); tri(A, C, B); }
  }
  k.tris(pos, col); pos.length = col.length = 0; k.dry = true;   // from here on: the outside of the rock
  // Rock layers on the cut faces: wavy ribbons clipped to the sea floor.
  const dark = new Color('#' + PAL.cut), light = new Color('#' + PAL.cut2), m = 60, bands = 34;
  for (const face of ['x', 'z']) for (const side of [1, -1]) for (let i = 0; i < m; i++) for (let s = 0; s < bands; s++) {
    if (!s) yield;
    const at = (t: number, lvl: number): P3 => {
      const u = -HALF + (2 * HALF * t) / m, x = face === 'x' ? side * HALF : u, z = face === 'x' ? u : side * HALF;
      const y = lvl === 0 ? BOTTOM : BOTTOM + lvl * 0.3 + 0.1 * Math.sin(u * 1.6 + (face === 'x' ? 4.2 : 0) + lvl * 0.25);
      return broken(x, Math.min(ground(x, z), Math.max(BOTTOM, y)), z);
    };
    const A = at(i, s), B = at(i + 1, s), C = at(i + 1, s === bands - 1 ? 60 : s + 1), D = at(i, s === bands - 1 ? 60 : s + 1);
    if (A[1] === D[1] && B[1] === C[1]) continue;   // above the sea floor here
    const c = s % 2 ? light : dark;
    for (const t of (face === 'z') === (side > 0) ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) { pos.push(...t); col.push(c.r, c.g, c.b); }
  }
  // Torn out of the world, not sawn off: the four cut faces end in a ragged line, and the rock under them hangs down to an off-centre point.
  const q = m / 2, U: Vector3[][] = [], deep = new Color('#' + PAL.rock).lerp(light, 0.4), hue = new Color();
  for (let j = 0; j <= q; j++) {
    U.push([]);
    for (let i = 0; i <= q; i++) {
      const edge = i === 0 || j === 0 || i === q || j === q, cell = (2 * HALF) / q, x = -HALF + i * cell + (edge ? 0 : (r() - 0.5) * cell * 0.75), z = -HALF + j * cell + (edge ? 0 : (r() - 0.5) * cell * 0.75);
      const in_ = 1 - Math.pow(Math.pow(Math.abs(x) / HALF, 3) + Math.pow(Math.abs(z) / HALF, 3), 1 / 3), tip = Math.max(0, 1 - Math.hypot(x - 0.5, z - 0.35) / 2.7), spur = Math.max(0, 1 - Math.hypot(x + 1.3, z - 1.2) / 1.1) + 0.8 * Math.max(0, 1 - Math.hypot(x - 1.7, z + 1.1) / 1);
      const rag = 0.1 + 0.2 * Math.abs(Math.sin(x * 2.7 + z * 1.9 + 1.4 * Math.sin(x * 1.3 - z * 2.2))) + r() * 0.16;
      const far = HALF / Math.max(Math.abs(x), Math.abs(z), 1e-3), pull = broken(x * far, BOTTOM, z * far)[Math.abs(x) > Math.abs(z) ? 0 : 2] / ((Math.abs(x) > Math.abs(z) ? x : z) * far || 1);   // as far in as the wall above it
      U[j].push(new Vector3(x * pull, BOTTOM - rag - 0.6 * smooth(0, 0.26, in_) - (0.95 * tip + 0.35 * spur) * smooth(0, 0.35, in_) - (edge ? 0 : r() * 0.22), z * pull));
    }
  }
  const slab = (A: Vector3, B: Vector3, C: Vector3) => { const s = 0.86 + r() * 0.24, y = (A.y + B.y + C.y) / 3; hue.copy(Math.sin(y * 9 + A.x) > 0.1 ? light : deep).multiplyScalar(1.25 * s); for (const t of [A, B, C]) { pos.push(t.x, t.y, t.z); col.push(hue.r, hue.g, hue.b); } };
  for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const A = U[j][i], B = U[j][i + 1], C = U[j + 1][i + 1], D = U[j + 1][i]; if ((i + j) % 2) { slab(A, B, D); slab(B, C, D); } else { slab(A, C, D); slab(A, B, C); } }
  const rim = [...U[q], ...U.map((w) => w[q]).reverse().slice(1), ...U[0].slice(0, -1).reverse(), ...U.map((w) => w[0]).slice(1)];   // once round the edge: front, right, back, left
  const top = (i: number) => { const s = Math.floor(i / m) % 4, u = -HALF + (2 * HALF * (i % m)) / m, [x, z] = [[u, HALF], [HALF, -u], [-u, -HALF], [-HALF, u]][s]; return new Vector3(...broken(x, BOTTOM, z)); };
  for (let i = 0; i < rim.length - 1; i++) { const A = rim[i], B = rim[i + 1], a2 = top(2 * i), m2 = top(2 * i + 1), b2 = top(2 * i + 2); for (const t of [A, B, b2, A, b2, m2, A, m2, a2]) { pos.push(t.x, t.y, t.z); col.push(dark.r, dark.g, dark.b); } }
  k.tris(pos, col); k.dry = false;
}

/** The lighthouse lamp, where its beam starts. */
const LH = 0.95;
const LEAN = 0.045, LH_BASE: P3 = [LIGHTHOUSE.x, ground(LIGHTHOUSE.x, LIGHTHOUSE.z) + 0.06 * LH, LIGHTHOUSE.z];
export const LAMP: P3 = [LH_BASE[0] - Math.sin(LEAN) * 2.24 * LH, LH_BASE[1] + Math.cos(LEAN) * 2.24 * LH, LH_BASE[2]];

const WINDOWS = [[0.95, 0.35], [1.55, 0.9]];

/** A small home that nobody built with a ruler: a sagging roof of clay tiles, wooden posts and a raised porch to sit on. */
function house(k: Kit, at: P3) {
  const r = rng(12), W = 0.5, ridge = [1.0, -0.1], sag = (x: number) => 0.075 * (1 - (x / W) ** 2) + 0.03 * x;
  k.prop(at, () => {
    k.box([0.98, 0.3, 0.98], PAL.rock, { at: [0, -0.13, 0], r: 0.03 }).box([0.9, 0.09, 0.26], PAL.wall, { at: [0, 0.045, 0.33], r: 0.025 });   // stone base, then the porch
    k.box([0.24, 0.06, 0.1], PAL.rock, { at: [0, 0.03, 0.49], r: 0.015 });
    k.extrude([[-0.29, 0], [0.31, 0], [0.33, 0.66], [0.01, 0.9], [-0.34, 0.6]], 0.8, PAL.wall, 0.015, { at: [0, 0, -0.1], rot: [0, Math.PI / 2, 0] });
    k.box([0.19, 0.36, 0.04], PAL.wood, { at: [0.02, 0.26, 0.225], rot: [0, 0, 0.05], r: 0.012 });
    for (const [x, tip] of [[-0.25, -0.07], [0.28, 0.09]]) k.box([0.17, 0.17, 0.03], PAL.wood, { at: [x, 0.31, 0.223], rot: [0, 0, tip], r: 0.01 }).box([0.12, 0.12, 0.03], PAL.lamp, { at: [x, 0.31, 0.232], rot: [0, 0, tip], glow: 1, r: 0.008 });
    k.box([0.03, 0.15, 0.15], PAL.lamp, { at: [0.415, 0.3, -0.08], rot: [0.08, 0, 0], glow: 1, r: 0.008 });
    for (const [x, tip] of [[-0.39, 0.05], [-0.14, -0.04], [0.17, 0.05], [0.4, -0.06]]) k.cyl(0.028, 0.022, 0.56, PAL.wood, { at: [x, 0.35, 0.42], rot: [0, 0, tip], seg: 8 });
    // The roof: rounded tiles in rows, no two quite alike. The front slope runs down over the porch.
    for (const [z1, y1, rows] of [[0.54, 0.63, 6], [-0.56, 0.56, 5]]) {
      const dz = z1 - ridge[1], dy = y1 - ridge[0], len = Math.hypot(dz, dy), lean = Math.atan2(dz, dy);
      k.box([2 * W, 0.03, len], PAL.tiles[3], { at: [0, (ridge[0] + y1) / 2 - 0.075, (ridge[1] + z1) / 2], rot: [lean - Math.PI / 2, 0, 0], r: 0.008 });
      for (let j = 0; j < rows; j++) for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 0.122 + (r() - 0.5) * 0.02, u = (j + 0.5) / rows;
        k.cyl(0.068, 0.056, (len / rows) * 1.2, PAL.tiles[Math.floor(r() * 5)], { at: [x, ridge[0] + dy * u - sag(x) * (1 - 0.4 * u) + 0.012 * ((rows - j) % 2) - 0.02, ridge[1] + dz * u], rot: [lean + Math.PI, 0, (r() - 0.5) * 0.12], scale: [1, 1, 0.62], seg: 7, ao: 0 });
      }
    }
    for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.185; k.cyl(0.062, 0.055, 0.2, PAL.tiles[i % 5], { at: [x, ridge[0] - sag(x) + 0.015, ridge[1]], rot: [0, 0, Math.PI / 2 + 0.03 - 0.3 * x], seg: 8, ao: 0 }); }
  }, { yaw: 0.5, scale: 0.64 });
}

function* island(k: Kit) {
  const at = (x: number, z: number, dy = 0): P3 => [x, ground(x, z) + dy, z];
  k.prop(LH_BASE, () => {
    k.cyl(0.52, 0.46, 0.34, PAL.rock, { at: [0, -0.1, 0], rot: [0, 0, -LEAN], seg: 18 });   // stone footing, sunk into the ground
    // Hand-stacked: each band sits a touch off the one below.
    for (let i = 0; i < 5; i++) { const r = 0.4 - 0.035 * i, o = i ? 0.012 : 0; k.cyl(r, r - 0.035, 0.4, i % 2 ? PAL.red : PAL.wall, { at: [o * Math.sin(i * 2.3), 0.2 + 0.4 * i, o * Math.cos(i * 1.7)], rot: [0, 0, o * 2 * Math.cos(i * 2.9)], seg: 28 }); }
    k.box([0.17, 0.34, 0.05], PAL.wood, { at: [0.2, 0.23, 0.34], rot: [-0.08, 0.53, 0], r: 0.015 });
    for (const [y, a] of WINDOWS) k.box([0.1, 0.16, 0.04], PAL.lamp, { at: [Math.sin(a) * (0.398 - 0.087 * y), y, Math.cos(a) * (0.398 - 0.087 * y)], rot: [0, a, 0], glow: 1, r: 0.012 });
    k.cyl(0.36, 0.36, 0.08, PAL.dark, { at: [0, 2.04, 0], seg: 28 }).cyl(0.17, 0.17, 0.32, PAL.lamp, { at: [0, 2.24, 0], glow: 1 });
    for (let i = 0; i < 6; i++) k.cyl(0.018, 0.018, 0.34, PAL.dark, { at: [0.2 * Math.cos(i * 1.047), 2.24, 0.2 * Math.sin(i * 1.047)], seg: 5 });
    k.cyl(0.33, 0.04, 0.28, PAL.tiles[1], { at: [0.012, 2.54, 0], rot: [0, 0, -0.06], seg: 28 }).ball(0.05, PAL.lamp, { at: [0.02, 2.7, 0], glow: 1, seg: 8 });
  }, { scale: LH, tilt: [0, 0, LEAN] });
  yield; house(k, at(HOUSE.x, HOUSE.z, 0.01)); yield;
  // A few round toy trees. A forest of small ones made the mountain look big, which is the lighthouse's job.
  const r = rng(23), put: number[][] = [[HOUSE.x, HOUSE.z, 0.42], [LIGHTHOUSE.x, LIGHTHOUSE.z, 0.62], [HOUSE.x + 0.3, HOUSE.z + 0.55, 0.38], [-1.0, -1.0, 0.24]];   // kept clear: both buildings, the front door, the jetty
  for (let t = 0, made = 0; t < 900 && made < 11; t++) {
    const x = -2.85 + r() * 2.9, z = -2.85 + r() * 2.9, y = ground(x, z), slope = Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => Math.abs(ground(x + a * 0.09, z + b * 0.09) - y))) / 0.09;   // all four sides: no roots over a cliff edge
    if (y < 0.24 || y > 1.45 || slope > 1.75 || toPath(x, z).d < 0.2 || put.some(([a, b, d]) => Math.hypot(a - x, b - z) < d)) continue;
    put.push([x, z, 0.36]); made++; yield;
    const s = (0.86 - 0.2 * y) * (0.8 + r() * 0.4), green = r() < 0.45 ? PAL.kelp : PAL.grass;   // smaller toward the tree line
    const pull = inland(x, z);
    k.prop([x * pull, y - 0.03, z * pull], () => {
      k.cyl(0.045, 0.045, 0.34, PAL.wood, { at: [0, 0.08, 0], seg: 7 });
      for (let i = 0; i < 3; i++) k.cone(0.3 - 0.075 * i, 0.38, green, { at: [0, 0.34 + 0.24 * i, 0], rot: [0, i, 0] });
    }, { scale: s, tilt: [(r() - 0.5) * 0.16, 0, (r() - 0.5) * 0.16] });
  }
  k.prop([-0.95, 0.02, -0.82], () => {
    for (let i = 0; i < 12; i++) k.box([0.4, 0.05, 0.145], PAL.wood, { at: [0.012 * Math.sin(i * 5), 0.26 + 0.008 * Math.sin(i * 3.1), -0.66 + 0.17 * i], rot: [0, 0.07 * Math.sin(i * 2.7), 0.03 * Math.sin(i * 4.3)], r: 0.012 });
    for (const s of [-1, 1]) for (const i of [1, 4, 8, 11]) k.cyl(0.032, 0.032, 0.8, PAL.wood, { at: [s * 0.19, 0.02, -0.66 + 0.17 * i], seg: 8 });
    k.cyl(0.022, 0.022, 0.5, PAL.wood, { at: [0.19, 0.53, 1.21], seg: 8 }).ball([0.05, 0.06, 0.05], PAL.lamp, { at: [0.19, 0.81, 1.21], glow: 1, seg: 10 });
  }, { scale: 0.62 });
}

/** The footpath's surface: a packed-earth ribbon a little proud of the ledge that `ground` cuts for it. */
function* footpath(k: Kit) {
  const W = 0.072, side = PATH.map((_, i) => {   // unit vector across the path
    const a = PATH[Math.max(0, i - 1)], b = PATH[Math.min(PATH.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l];
  });
  const pos: number[] = [], col: number[] = [], top = new Color('#eebf86'), rim = new Color('#c78d5c');
  const quad = (a: P3, b: P3, c: P3, d: P3, tint: Color, k2: number) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); col.push(tint.r * k2, tint.g * k2, tint.b * k2); } };
  const at = (i: number, s: number, dy: number): P3 => [PATH[i][0] + side[i][0] * s, PATH[i][1] + dy, PATH[i][2] + side[i][1] * s];
  for (let i = 0; i < PATH.length - 1; i++) {
    const shade = 0.96 + 0.05 * ((i * 7) % 3) / 2;
    quad(at(i, -W, 0.022), at(i, W, 0.022), at(i + 1, W, 0.022), at(i + 1, -W, 0.022), top, shade);
    quad(at(i, W, 0.022), at(i, W + 0.025, -0.07), at(i + 1, W + 0.025, -0.07), at(i + 1, W, 0.022), rim, 1);
    quad(at(i, -W - 0.025, -0.07), at(i, -W, 0.022), at(i + 1, -W, 0.022), at(i + 1, -W - 0.025, -0.07), rim, 1);
  }
  k.tris(pos, col);
  yield;
  // Lamp posts on the downhill side: at this size they are what says "people walk here".
  for (const i of [9, 21, 31, 43, 53]) {
    const s = ground(...spot(at(i, 0.3, 0))) < ground(...spot(at(i, -0.3, 0))) ? 1 : -1, [x, , z] = at(i, s * 0.115, 0);
    k.prop([x, ground(x, z), z], () => { k.cyl(0.011, 0.009, 0.22, PAL.wood, { at: [0, 0.1, 0], seg: 6 }).ball([0.024, 0.03, 0.024], PAL.lamp, { at: [0, 0.225, 0], glow: 1, seg: 8 }); });
  }
}
const spot = (p: P3): [number, number] => [p[0], p[2]];

/** The longest job in the build. It yields true when the loader should move. */
function* reef(k: Kit, rand: () => number) {
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)], range = (a: number, b: number) => a + rand() * (b - a);
  const used: [number, number, number][] = [[CABINET.x, CABINET.z, 0.55], [CABINET.x, CABINET.z + 0.6, 0.45], [...KOLAM_AT, 0.62], ...SHIP.clear, ...WELLS.map(([x, z]): [number, number, number] => [x, z, 0.24]),
    ...RUINS.map(([kind, x, z, , s]): [number, number, number] => [x, z, s * (kind === 'jars' || kind === 'stone' ? 0.26 : 0.46)])];
  const kelp = () => {
    for (let i = 0; i < 5; i++) {
      const ph = rand() * 6, x = range(-0.16, 0.16), z = range(-0.16, 0.16), h = range(1.0, 1.9), pts: P3[] = [], rad: number[] = [];
      for (let t = 0; t < 8; t++) { pts.push([x + (0.1 * Math.sin(ph + t * 0.8) * t) / 4, -0.05 + (h * t) / 7, z + (0.06 * Math.cos(ph + t * 0.7) * t) / 4]); rad.push(0.042 * Math.sin(Math.PI * Math.min(1, 0.25 + (t / 7) * 0.75)) + 0.004); }
      k.tube(pts, rad, PAL.kelp, 5, { sway: 0.2, ao: 0.5 });
    }
  };
  // Corals grow in patches: each patch has its own kind, and a few strangers.
  const kinds = Object.keys(CORALS), patch = Array.from({ length: 22 }, (_, i) => ({ x: range(-HALF, HALF), z: range(-HALF, HALF), kind: kinds[i % kinds.length] }));
  for (let t = 0, made = 0; t < 5000 && made < 135; t++) {
    const x = range(-HALF + 0.36, HALF - 0.36), z = range(-HALF + 0.36, HALF - 0.36), y = ground(x, z);
    if (y > -0.7) continue;   // before the slope, which costs four more looks at the ground
    const slope = Math.hypot(ground(x + 0.08, z) - ground(x - 0.08, z), ground(x, z + 0.08) - ground(x, z - 0.08)) / 0.16;
    if (slope > 0.75) continue;
    let s = range(0.7, 1.35) * (y < -2.4 ? 1.05 : 0.85);
    const lane = Math.abs(z - PLANE_Z) < 0.42 || Math.abs(Math.hypot((x - GUARD.x) / GUARD.rx, (z - GUARD.z) / GUARD.rz) - 1) < 0.35;      // the sub or the hammerhead swims here: low growth only
    if (lane) s = range(0.42, 0.6);
    const near = patch.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)), edge = Math.max(Math.abs(x), Math.abs(z)) > HALF - 0.55, chance = rand();
    let kind = chance < 0.68 ? near.kind : pick(kinds); if (CORALS[kind].tall && (lane || edge)) kind = pick(['plates', 'brain', 'cauliflower', 'anemone', 'rods']);
    const weed = chance > 0.93 && !lane, room = 0.86 * (weed ? 0.24 : CORALS[kind].room);
    if (used.some(([a, b, r]) => (a - x) ** 2 + (b - z) ** 2 < (r + room * s) ** 2)) continue;
    used.push([x, z, room * s]); made++;
    k.prop([x, y, z], () => (weed ? kelp() : CORALS[kind].grow(k, rand)), { yaw: kind === 'fan' ? 0.5 + range(-0.5, 0.5) : rand() * 6.3, scale: s });
    yield made % 30 === 0;
  }
}

/** The treasure at the bottom: an arcade machine, half sunk in the sand and switched off. Decades down there have
 *  cracked, rusted and half buried it, and it still runs: old technology worth bringing back. */
const CABINET_AT: P3 = [CABINET.x, ground(CABINET.x, CABINET.z) - 0.1, CABINET.z], LEANS = { tilt: [0.03, 0.14, -0.11] as P3, scale: CABINET.s, star: true };
function wreck(k: Kit) {
  const RUSTY = 'a8603f', DEEP = '7d4540', r = rng(9), face = (side: number, y: number, z: number, w: number, h: number, c: string, rot = 0) => k.box([0.012, h, w], c, { at: [side * 0.301, y, z], rot: [rot, 0, 0], r: 0.005, ao: 0 });
  for (const s of [-1, 1]) { face(s, 0.2, -0.16, 0.24, 0.3, RUSTY, 0.1); face(s, 0.1, 0.12, 0.3, 0.16, RUSTY, -0.06); face(s, 0.15, -0.12, 0.13, 0.15, DEEP, 0.2); face(s, 1.12, -0.2, 0.17, 0.14, RUSTY, 0.3); }
  face(1, 0.62, -0.1, 0.22, 0.26, PAL.dark, 0.14); face(1, 0.74, -0.09, 0.27, 0.045, RUSTY, 0.22);   // a side panel rusted through
  k.box([0.3, 0.17, 0.014], RUSTY, { at: [-0.09, 0.14, 0.341], rot: [0, 0, 0.06], r: 0.005 }).box([0.2, 0.13, 0.016], PAL.dark, { at: [0.12, 0.25, 0.341], rot: [0, 0, -0.12], r: 0.005 }).box([0.22, 0.13, 0.014], PAL.sub, { at: [0.2, 0.12, 0.375], rot: [0.22, 0, -0.5], r: 0.005 });   // the coin door hangs off
  // A crack across the lit screen and one through the sign.
  k.tube([[0.235, 1.03, 0.153], [0.13, 0.965, 0.166], [0.15, 0.9, 0.178], [0.05, 0.83, 0.191], [0.075, 0.76, 0.203]], [0.004, 0.006, 0.005, 0.006, 0.003], PAL.dark, 4, { ao: 0 }).tube([[0.13, 0.965, 0.166], [0.21, 0.92, 0.174], [0.238, 0.86, 0.185]], [0.005, 0.004, 0.002], PAL.dark, 4, { ao: 0 });
  k.tube([[-0.24, 1.29, 0.27], [-0.13, 1.24, 0.29], [-0.15, 1.2, 0.302], [-0.06, 1.155, 0.316]], [0.003, 0.006, 0.005, 0.003], PAL.dark, 4, { ao: 0 });
  // What has moved in: barnacles and a sponge on the roof.
  for (let i = 0; i < 26; i++) { const s = i % 3 ? 1 : -1, a = 0.013 + r() * 0.014, low = i < 17; k.cyl(a, a * 0.55, a * 1.1, i % 4 ? PAL.cream : 'c9b6e8', { at: [s * 0.306, low ? 0.08 + r() * 0.3 : 0.95 + r() * 0.3, -0.32 + r() * (low ? 0.6 : 0.36)], rot: [0, 0, -s * Math.PI / 2], seg: 6, ao: 0 }); }
  k.lump([0.11, 0.06, 0.1], PAL.coral[2], 2, 0.1, r, { at: [-0.2, 1.37, -0.05] }).lump([0.07, 0.045, 0.06], PAL.coral[3], 2, 0.1, r, { at: [-0.09, 1.365, 0.07] });
  for (let i = 0; i < 4; i++) k.cyl(0.028, 0.036, 0.09 + r() * 0.1, PAL.coral[0], { at: [0.16 + 0.055 * (i % 2), 1.4, -0.2 + i * 0.055], rot: [0, 0, (r() - 0.5) * 0.4], seg: 8 });
}
function* cabinet(k: Kit) {
  yield* k.grow(CABINET_AT, function* () {
    k.extrude([[-0.36, 0], [0.32, 0], [0.32, 0.46], [0.42, 0.5], [0.42, 0.62], [0.16, 0.72], [0.1, 1.05], [0.3, 1.12], [0.22, 1.35], [-0.36, 1.35]], 0.56, PAL.sub, 0.02, { rot: [0, -Math.PI / 2, 0] });
    const tilt = 0.18;   // the screen leans back
    k.box([0.48, 0.3, 0.02], PAL.coral[0], { at: [0, 0.885, 0.16], rot: [-tilt, 0, 0], glow: 0.9, r: 0.008 });
    ['0110110', '1111011', '1111111', '0101110', '0011100', '0001000'].forEach((row, i) => [...row].forEach((c, j) => {
      if (c === '1') k.box([0.03, 0.03, 0.012], 'ffffff', { at: [(j - 3) * 0.034, 0.97 - i * 0.034, 0.158 + 0.0062 * i], rot: [-tilt, 0, 0], glow: 1, r: 0.002 });
    }));
    k.box([0.5, 0.17, 0.02], PAL.lamp, { at: [0, 1.235, 0.275], rot: [-0.33, 0, 0], glow: 1, r: 0.008 });
    yield; wreck(k); yield;
    // Repairs, like the submarine's: riveted plates that never quite match.
    for (const [side, y, z, w, h, rot, c] of [[1, 0.44, 0.1, 0.26, 0.2, 0.08, 'e0a044'], [1, 1.02, -0.17, 0.2, 0.17, -0.12, 'd9913a'], [-1, 0.56, -0.08, 0.28, 0.24, -0.07, 'e6b45a'], [-1, 0.98, -0.06, 0.18, 0.13, 0.2, 'b9825a']] as [number, number, number, number, number, number, string][]) {
      k.box([0.014, h, w], c, { at: [side * 0.303, y, z], rot: [rot, 0, 0], r: 0.005, ao: 0 });
      for (const a of [-1, 1]) for (const b of [-1, 0, 1]) { const u = a * (h / 2 - 0.022), q = b * (w / 2 - 0.022); k.ball(0.0095, '43368f', { at: [side * 0.312, y + u * Math.cos(rot) - q * Math.sin(rot), z + u * Math.sin(rot) + q * Math.cos(rot)], seg: 6, ao: 0 }); }
    }
    yield;
    // And where the paint has gone: ragged rust in a halo of dirty gold.
    for (const [side, y, z, size, seed] of [[1, 0.84, 0.0, 0.055, 1], [1, 0.75, 0.05, 0.02, 4], [1, 1.25, 0.1, 0.038, 2.4], [1, 1.19, 0.05, 0.014, 6], [1, 0.3, 0.17, 0.035, 3], [-1, 0.79, -0.18, 0.06, 4.2], [-1, 0.72, -0.1, 0.022, 9], [-1, 0.88, -0.24, 0.016, 2], [-1, 0.38, 0.17, 0.045, 5], [-1, 0.47, 0.12, 0.016, 1], [-1, 1.22, 0.1, 0.035, 6], [0, 0.46, -0.16, 0.045, 7.5], [0, 0.4, 0.21, 0.025, 8]]) for (const [grow, lift, c] of RUST) {
      const edge = Array.from({ length: 30 }, (_, j): [number, number] => { const q = (j / 30) * Math.PI * 2, w = size * grow * ragged(q, seed + grow); return [Math.cos(q) * w, Math.sin(q) * w * 1.25]; });
      k.extrude(edge, 0.004, c, 0, side ? { at: [side * (0.299 + lift * 0.0025), y, z], rot: [0, side * Math.PI / 2, 0], ao: 0 } : { at: [z, y, 0.339 + lift * 0.0025], ao: 0 });
    }
    k.cyl(0.014, 0.014, 0.14, PAL.dark, { at: [-0.15, 0.715, 0.3], rot: [0, 0, 0.35], seg: 6 }).ball(0.04, PAL.coral[1], { at: [-0.178, 0.785, 0.3], seg: 10 });
    k.cyl(0.03, 0.03, 0.03, PAL.coral[3], { at: [0.07, 0.68, 0.32], seg: 10 }).cyl(0.022, 0.022, 0.012, PAL.dark, { at: [0.16, 0.668, 0.32], seg: 10 });   // one button is just a hole
  }, LEANS);
}
/** Dead, frosted glass over the screen and sign, as on the submarine. Taken away when the last light goes in. */
export function buildOffGlass() {
  const k = new Kit();
  k.prop(CABINET_AT, () => { k.box([0.485, 0.305, 0.03], '3c5480', { at: [0, 0.885, 0.176], rot: [-0.18, 0, 0], r: 0.008 }).box([0.505, 0.175, 0.03], '6b5a4e', { at: [0, 1.236, 0.28], rot: [-0.33, 0, 0], r: 0.008 }); }, { ...LEANS, box: false });
  return k.build();
}
/** The lighthouse switched off: a dark lantern room and dark windows. Taken away when the game is shipped. */
export function buildOffLamp() {
  const k = new Kit(), off = '3a3170';
  k.prop(LH_BASE, () => {
    k.cyl(0.182, 0.182, 0.33, off, { at: [0, 2.24, 0] }).ball(0.056, off, { at: [0.02, 2.7, 0], seg: 8 });
    for (const [y, a] of WINDOWS) k.box([0.106, 0.166, 0.05], off, { at: [Math.sin(a) * (0.398 - 0.087 * y), y, Math.cos(a) * (0.398 - 0.087 * y)], rot: [0, a, 0], r: 0.012 });
  }, { scale: LH, tilt: [0, 0, LEAN], box: false });
  return k.build();
}
/** Middle of the screen, where the last light lands. */
export const SCREEN: P3 = [CABINET.x - 0.05, ground(CABINET.x, CABINET.z) - 0.07 + 0.9 * CABINET.s, CABINET.z + 0.2];

/** `step` moves the loader; in between, calm.ts lets the page breathe, so nothing freezes on a slow phone. */
export async function buildWorld(seed: number, step: () => Promise<void>) {
  const k = new Kit();
  for (const part of [terrain, footpath, island, cabinet, fossils, city, shipwreck]) { await calm(part(k)); await step(); }
  for (const loader of reef(k, rng(seed))) await (loader ? step() : breathe());
  const g = k.build(); await step(); return g;
}

/** Cuts the world into slabs by depth, plus the finds in the two far cut faces. Points are shared, only the triangle lists differ. A prop is never split. */
export function* slice(g: BufferGeometry) {
  const CUTS = [-0.4, -2.3, -4.1], pos = g.getAttribute('position').array, aux = g.getAttribute('aAux').array, cen = g.getAttribute('aCenter').array, idx = g.index!.array, lists: number[][] = Array.from({ length: 6 }, () => []);
  for (let i = 0; i < idx.length; i += 3) {
    if (i % 6000 === 0) yield;
    const a = idx[i] * 3, prop = aux[a] !== 0, y = prop ? cen[a + 1] : (pos[a + 1] + pos[idx[i + 1] * 3 + 1] + pos[idx[i + 2] * 3 + 1]) / 3;
    const n = prop && cen[a + 2] < -HALF ? 5 : prop && cen[a] < -HALF ? 4 : CUTS.filter((c) => y < c).length;
    lists[n].push(idx[i], idx[i + 1], idx[i + 2]);
  }
  // Every slab holds all the points, so they share one ball round them: three would work it out again for each, in the first frame.
  yield; g.computeBoundingSphere(); const slabs: { geo: BufferGeometry; box: Box3; behind: { axis: number } | null }[] = [];
  for (const l of lists) if (l.length) {
    yield; const geo = new BufferGeometry(), box = new Box3(), v = new Vector3(), n = lists.indexOf(l); for (const k of Object.keys(g.attributes)) geo.setAttribute(k, g.attributes[k]); geo.boundingSphere = g.boundingSphere;
    geo.setIndex(new BufferAttribute(new Uint32Array(l), 1)); for (const i of l) box.expandByPoint(v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
    slabs.push({ geo, box: box.expandByScalar(0.35), behind: n > 3 ? { axis: n === 4 ? 0 : 2 } : null });   // room for swaying and popping in
  }
  return slabs;
}

/** The propeller every submarine shares. */
export function buildScrew() {
  const prop = new Kit();
  prop.prop([0, 0, 0], () => {
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; prop.ball([0.03, 0.16, 0.07], PAL.cream, { at: [0, 0.17 * Math.cos(a), 0.17 * Math.sin(a)], rot: [a, 0.5, 0], seg: 10 }); }
  }, { box: false });
  return prop.build();
}

/** A small rowing boat, bow along +x, y = 0 at the waterline. */
export function buildBoat() {
  const k = new Kit(), up: P3 = [-Math.PI / 2, 0, 0];
  const plan = (s: number): [number, number][] => [[-0.3 * s, -0.1 * s], [-0.1 * s, -0.14 * s], [0.14 * s, -0.12 * s], [0.36 * s, 0], [0.14 * s, 0.12 * s], [-0.1 * s, 0.14 * s], [-0.3 * s, 0.1 * s]];
  k.prop([0, 0, 0], () => {
    k.extrude(plan(0.84), 0.1, PAL.cream, 0.02, { at: [0, -0.02, 0], rot: up }).extrude(plan(1), 0.07, 'ffffff', 0.015, { at: [0, 0.07, 0], rot: up });
    k.extrude(plan(0.78), 0.02, PAL.wood, 0, { at: [0, 0.115, 0], rot: up });
    for (const x of [-0.14, 0.06]) k.box([0.06, 0.03, 0.22], PAL.cream, { at: [x, 0.135, 0], r: 0.008 });
    k.cyl(0.013, 0.013, 0.42, PAL.dark, { at: [0.2, 0.3, 0], seg: 6 }).box([0.13, 0.08, 0.012], 'ffffff', { at: [0.135, 0.46, 0], r: 0.004 });
  });
  return k.build();
}

/** A gull in two parts so the wings can beat: body with its beak along +x, and one wing along +z. */
export function buildGull() {
  const body = new Kit(), wing = new Kit();
  body.prop([0, 0, 0], () => {
    body.ball([0.13, 0.045, 0.045], 'ffffff', { seg: 10, ao: 0.1 }).ball(0.04, 'ffffff', { at: [0.12, 0.025, 0], seg: 8, ao: 0 });
    body.cone(0.014, 0.05, PAL.coral[1], { at: [0.175, 0.02, 0], rot: [0, 0, -Math.PI / 2], seg: 5 }).box([0.08, 0.012, 0.07], 'ffffff', { at: [-0.14, 0.005, 0], r: 0.004 });
  }, { box: false });
  wing.prop([0, 0, 0], () => {
    wing.ball([0.055, 0.01, 0.13], 'ffffff', { at: [0, 0, 0.12], seg: 10, ao: 0 }).ball([0.035, 0.008, 0.07], PAL.dark, { at: [-0.012, 0, 0.27], seg: 8, ao: 0 });
  }, { box: false });
  return { body: body.build(), wing: wing.build() };
}

export function buildCrate() {
  const k = new Kit(), s = 0.16;
  k.prop([0, 0, 0], () => {
    k.box([s, s, s], 'b9794a', { r: 0.012 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      k.box([s * 1.1, 0.028, 0.028], 'e0a35f', { at: [0, a * s * 0.48, b * s * 0.48], r: 0.006 });
      k.box([0.028, s * 1.1, 0.028], 'e0a35f', { at: [a * s * 0.48, 0, b * s * 0.48], r: 0.006 });
      k.box([0.028, 0.028, s * 1.1], 'e0a35f', { at: [a * s * 0.48, b * s * 0.48, 0], r: 0.006 });
    }
  });
  return k.build();
}

/** A corked bottle with a rolled note inside, lying on its side. */
export function buildBottle() {
  const k = new Kit(), side: P3 = [0, 0, -Math.PI / 2], glass = '58d6bd';
  k.prop([0, 0, 0], () => {
    k.cyl(0.05, 0.05, 0.05, glass, { at: [-0.075, 0, 0], rot: side, glow: 0.25 }).cyl(0.047, 0.047, 0.07, PAL.cream, { at: [-0.015, 0, 0], rot: side, glow: 0.45 }).cyl(0.05, 0.05, 0.04, glass, { at: [0.04, 0, 0], rot: side, glow: 0.25 });
    k.cyl(0.05, 0.02, 0.045, glass, { at: [0.082, 0, 0], rot: side, glow: 0.25 }).cyl(0.02, 0.02, 0.05, glass, { at: [0.125, 0, 0], rot: side, seg: 12, glow: 0.25 }).cyl(0.017, 0.02, 0.03, PAL.wood, { at: [0.16, 0, 0], rot: side, seg: 10 });
    k.cyl(0.0505, 0.0505, 0.014, PAL.red, { at: [-0.015, 0, 0], rot: side });   // the ribbon round the note
  }, { box: false });
  return k.build();
}

/** One cloud, instanced. */
export function buildCloud() {
  const k = new Kit();
  k.prop([0, 0, 0], () => {
    for (const [d, h, r] of [[0, 0, 0.34], [0.34, -0.05, 0.26], [-0.34, -0.06, 0.25], [0.6, -0.12, 0.16], [0.12, 0.18, 0.24]]) k.ball(r, 'f4f0ff', { at: [d * 0.8, h, -d * 0.6], seg: 18, ao: 0.1 });
  });
  return k.build();
}

export function buildSun() {
  const k = new Kit();
  k.prop([0, 0, 0], () => { k.ball(0.4, 'fff4cc', { glow: 1, seg: 28, ao: 0 }); });
  return k.build();
}

export const matrixFrom = (m: Matrix4, x: number, y: number, z: number, yaw: number, roll: number, s: number) =>
  m.makeRotationY(yaw).multiply(tmp.makeRotationZ(roll)).scale(vs.setScalar(s)).setPosition(x, y, z);
const tmp = new Matrix4(), vs = new Vector3();
