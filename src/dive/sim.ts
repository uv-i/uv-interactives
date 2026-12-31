/**
 * The dive's rules, with no rendering in it: how the sub moves, where the
 * pickups are, what the seed changes. Self-check: `node src/dive/sim.check.mjs`.
 *
 * SCALE: this is a toy, so size says how much a thing matters, not how many metres it is.
 *   star      the submarine: biggest on the poster, the only bright gold in the water
 *   landmark  the lighthouse, 2.6 tall: dark until the game is shipped, so it is the question
 *   goal      the arcade machine, 1.3 tall: also dark, the answer
 *   backdrop  mountain (2.2, always below the lamp), house, trees, boats, reef: smaller and calmer
 * why not true metres: tried it, everything looked believable and nothing asked to be played.
 *
 * World units: the block is 6 x 6 wide, y = 0 is the waterline, the floor is
 * about y = -5. The player moves on one upright plane near the front cut face.
 */
export type V2 = { x: number; y: number };

export const HALF = 3;          // half the block's width
export const BOTTOM = -6.2;     // underside of the rock
export const PLANE_Z = 2.2;     // the upright plane the sub travels on
export const METRES = 9.2;      // metres shown on the gauge per world unit
export const SUB_R = 0.2;
export const REACH = 2.2;       // how far sideways the sub may go: the camera stops short of the block's sides

// why sound before light: the whale is heard in the dark before anything down there can be seen. why not art first: the grey world is the lesson.
export const LAYERS = ['physics', 'art', 'sound', 'light', 'juice'] as const;
export type Layer = (typeof LAYERS)[number];

/** Where the sub starts, the five pickups in LAYERS order, then the arcade cabinet. */
// The first pickup is in view from the start, even on a narrow phone.
export const START: V2 = { x: 0.2, y: -1.0 };
export const PICKUPS: V2[] = [
  { x: -0.7, y: -1.0 },
  { x: 1.5, y: -1.85 },
  { x: -1.7, y: -2.6 },
  { x: 1.6, y: -3.3 },
  { x: -1.4, y: -4.25 },
  { x: 1.12, y: -3.9 },
];
/** The arcade machine the last light goes into, and the middle of its screen. */
export const CABINET = { x: 1.72, z: 1.3, s: 0.95 };
/** The hammerhead's round, guarding the machine. The reef stays low along it. */
export const GUARD = { x: CABINET.x - 0.2, z: CABINET.z - 0.17, rx: 0.98, rz: 0.8, up: 0.46 };

/** The drowned port: what, x, z, turned, size. The clearest group is the market behind the machine. */
export const RUINS: [string, number, number, number, number][] = [
  ['corner', -1.95, 0.12, 0.15, 0.72], ['jars', -1.3, 0.12, 0.4, 0.8],                                   // upper ledge
  ['hall', -2.05, 1.0, 0.1, 0.95], ['front', -0.62, 0.42, 0.3, 0.8], ['corner', 0.5, -0.55, 0.45, 0.85], ['jars', -1.2, 0.95, 1, 0.9],   // middle ledge
  ['stall', 1.02, 0.06, 0.12, 0.95], ['stall', 1.68, -0.05, 0, 1], ['stall', 2.35, 0.05, -0.12, 0.95],   // the night market, on the floor behind the machine
  ['front', -0.05, 1.12, 0.12, 0.95], ['jars', 2.55, 1.9, 0.3, 1], ['jars', 0.02, 1.68, 2, 0.95], ['boat', -2.1, 1.98, 0.35, 0.95],   // the floor
  // One stone near each light, in LAYERS order and then the machine.
['stone', -1.02, -0.31, 0.42, 0.85], ['stone', -0.06, -1.48, -0.2, 0.9], ['stone', -1.52, 0.66, 0.5, 0.72], ['stone', 0.88, -1.05, -0.34, 1], ['stone', -1.02, 1.86, 0.24, 0.8], ['stone', 0.36, 1.42, 0.36, 0.92],
];
/** Clay wells. Once Juice is on, bubbles and fish burst out as you pass. */
export const WELLS: [number, number][] = [[-0.5, 1.72], [-1.62, 1.18], [2.5, 1.35]];
/** The wreck: middle, heading, and the circles nothing else may grow in. Out in the deep corner, under the whale, seen through the side glass and past the machine. */
export const SHIP = { x: 2.22, z: -1.72, yaw: 1.32, clear: [[2.38, -2.5, 0.42], [2.25, -1.95, 0.5], [2.18, -1.4, 0.5], [2.08, -0.9, 0.36]] as [number, number, number][] };
/** The tipped court with the kolam. */
export const KOLAM_AT: [number, number] = [0.62, 2.53];

/** Where the bottle with a note may be hiding. Each dive picks one. All are off the straight route, so it is found by looking around. */
export const BOTTLES: V2[] = [{ x: -1.9, y: -0.8 }, { x: 1.95, y: -0.85 }, { x: -1.7, y: -1.6 }, { x: 2, y: -2.6 }, { x: -1.5, y: -3.4 }, { x: 2, y: -4.3 }];

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Small seeded random (mulberry32). Same sea number, same sea. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sea floor height. Terraces falling away from the island in the back-left corner. */
const STEPS: [number, number][] = [
  [0, 1.25], [0.26, 1.02], [0.31, 0.4], [0.42, 0.28], [0.47, -0.2], [0.51, -1.25],
  [0.58, -1.55], [0.62, -2.9], [0.78, -3.3], [0.83, -4.7], [1.5, -5.2],
];
/** The mountain is the lighthouse's backdrop. The evening sun goes down behind its shoulder. */
export const PEAK = { x: -2.2, z: -2.2, h: 1.2, r: 1.7 };
/** Level building plots: x, z, height, flat radius, radius where the natural slope takes over. */
export const HOUSE = { x: -2.2, z: -0.72 }, LIGHTHOUSE = { x: -0.85, z: -2.2 };
const PLOTS = [[HOUSE.x, HOUSE.z, 0.42, 0.38, 0.66], [LIGHTHOUSE.x, LIGHTHOUSE.z, 0.5, 0.5, 0.8]];
/** The footpath: x, height, z. House door, down to the dock, up to the lighthouse door. It follows the
 *  slope's own contour, so the cut into the mountain stays shallow. */
const WAY = [
  [-2.085, 0.42, -0.51], [-1.95, 0.42, -0.34], [-1.78, 0.42, -0.4], [-1.6, 0.41, -0.55], [-1.4, 0.4, -0.69], [-1.22, 0.34, -0.84], [-1.08, 0.25, -1.0],
  [-0.95, 0.165, -1.17],   // just under the jetty's deck, so the planks land on the path
  [-0.87, 0.23, -1.31], [-0.8, 0.32, -1.47], [-0.72, 0.41, -1.63], [-0.622, 0.5, -1.81],
];
/** Rounded corners (Catmull-Rom), 5 pieces to a leg. */
export const PATH = WAY.slice(1).flatMap((_, i) => {
  const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((n) => WAY[clamp(n, 0, WAY.length - 1)]);
  return Array.from({ length: i === WAY.length - 2 ? 6 : 5 }, (_, k) => { const t = k / 5; return b.map((p1, j) => p1 + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * p1 + 4 * c[j] - d[j] + t * (3 * (p1 - c[j]) + d[j] - a[j])))); });
});
/** How far a spot is from the path, and the path's height there. */
export function toPath(x: number, z: number) {
  let best = 1e18, y = 0;   // squared until the end: ground() asks this for every corner on the island
  for (let i = 0; i < PATH.length - 1; i++) {
    const a = PATH[i], b = PATH[i + 1], ux = b[0] - a[0], uz = b[2] - a[2], px = x - a[0], pz = z - a[2], t = clamp((px * ux + pz * uz) / (ux * ux + uz * uz), 0, 1), dx = px - ux * t, dz = pz - uz * t, d = dx * dx + dz * dz;
    if (d < best) { best = d; y = a[1] + (b[1] - a[1]) * t; }
  }
  return { d: Math.sqrt(best), y };
}
export function ground(x: number, z: number) {
  const a = (x + HALF) / (2 * HALF), b = (z + HALF) / (2 * HALF);
  // Fixed wobble, not seeded: the terrain is design, only the dressing varies.
  const s = Math.hypot(a, b)
    + 0.03 * Math.sin(x * 1.7 + 0.6) * Math.cos(z * 1.3 - 0.4)
    + 0.012 * Math.sin(x * 4.1 + z * 3.3);
  let h = STEPS[STEPS.length - 1][1];
  for (let i = 0; i < STEPS.length - 1; i++) {
    const [s0, h0] = STEPS[i], [s1, h1] = STEPS[i + 1];
    if (s <= s1) { h = lerp(h0, h1, smooth(s0, s1, s)); break; }
  }
  h += 0.05 * Math.sin(x * 2.3 + 1) * Math.sin(z * 2.1);
  const px = x - PEAK.x, pz = z - PEAK.z, an = Math.atan2(pz, px), d = Math.hypot(px, pz) * (1 + 0.13 * Math.sin(an * 3 + 0.7) + 0.06 * Math.sin(an * 7));
  if (d < PEAK.r) h += PEAK.h * (1 - d / PEAK.r) ** 1.15;
  for (const [cx, cz, y, r0, r1] of PLOTS) h = lerp(y, h, smooth(r0, r1, Math.hypot(x - cx, z - cz)));
  if (x > -2.4 && x < -0.1 && z > -2.5 && z < 0) { const p = toPath(x, z); if (p.d < 0.38) h = lerp(p.y, h, smooth(0.2, 0.38, p.d)); }
  return h;
}

/* ------------------------------------------------------------------ movement */

export interface Sub { x: number; y: number; vx: number; vy: number; dashIn: number; bump: number }
export interface Input { x: number; y: number; dash: boolean }   // x, y in -1..1
export interface Feel { thrust: number; linear: number; quad: number; drift: number; bounce: number }

/** Two sets of numbers, one function. That difference IS the first lesson:
 *  grey stops and starts dead, physics has weight, glide and a bob. */
export const FEEL_GREY: Feel = { thrust: 13, linear: 11, quad: 0, drift: 0, bounce: 0 };
export const FEEL_REAL: Feel = { thrust: 5.6, linear: 1.05, quad: 1.35, drift: 0.3, bounce: 0.6 };
export const mixFeel = (t: number): Feel => {
  const k = {} as Feel;
  for (const key of Object.keys(FEEL_GREY) as (keyof Feel)[]) k[key] = lerp(FEEL_GREY[key], FEEL_REAL[key], t);
  return k;
};

export const STEP = 1 / 60;
const DASH = 3.1, DASH_WAIT = 0.9;

export const newSub = (p: V2 = START): Sub => ({ x: p.x, y: p.y, vx: 0, vy: 0, dashIn: 0, bump: 0 });

/** One fixed slice of time. why fixed: with the frame's own dt, drag and
 *  collisions come out different on a 120 Hz screen and on a 30 fps phone. */
export function stepSub(s: Sub, input: Input, f: Feel, time: number) {
  const len = Math.hypot(input.x, input.y), k = len > 1 ? 1 / len : 1;
  const ix = input.x * k, iy = input.y * k;
  const speed = Math.hypot(s.vx, s.vy);
  const drag = f.linear + f.quad * speed;
  s.vx += (ix * f.thrust - s.vx * drag) * STEP;
  s.vy += (iy * f.thrust * 0.9 - s.vy * drag + Math.cos(time * 1.7) * f.drift) * STEP;
  s.dashIn = Math.max(0, s.dashIn - STEP);
  let dashed = false;
  if (input.dash && s.dashIn === 0 && len > 0.1) {
    s.vx += (ix / len / k) * DASH; s.vy += (iy / len / k) * DASH; s.dashIn = DASH_WAIT; dashed = true;
  }
  s.x += s.vx * STEP;
  s.y += s.vy * STEP;
  s.bump = 0;
  const hit = (axis: 'x' | 'y', limit: number, sign: number) => {
    if ((s[axis] - limit) * sign <= 0) return;
    const v = axis === 'x' ? 'vx' : 'vy';
    s[axis] = limit;
    s.bump = Math.max(s.bump, Math.abs(s[v]));
    s[v] *= -f.bounce;
  };
  hit('x', REACH, 1);
  hit('x', -REACH, -1);
  hit('y', -0.34, 1);
  hit('y', ground(s.x, PLANE_Z) + SUB_R + 0.12, -1);
  return dashed;
}

export interface Crate { x: number; y: number; vx: number; vy: number; r: number; a: number; va: number; hx: number; hy: number; heavy: boolean; thud: number }
export const CRATES: V2[] = [{ x: 0.1, y: -0.45 }, { x: 0.3, y: -1.5 }, { x: -1.4, y: -1.5 }, { x: 0.5, y: -2.4 }, { x: -0.2, y: -3.2 }, { x: 0.2, y: -4.3 }];
/** Clay jars. In the grey world they hang in mid-water as if someone forgot gravity. Physics drops them all at once. */
export const JARS: V2[] = [{ x: -1.3, y: -0.62 }, { x: -0.72, y: -1.68 }, { x: 0.95, y: -0.7 }, { x: 1.35, y: -1.2 }, { x: -1.15, y: -1.95 }, { x: 1.1, y: -1.95 }, { x: 1.9, y: -0.6 }];
export const newCrates = (): Crate[] => [...CRATES, ...JARS].map((c, i) => ({ ...c, vx: 0, vy: 0, r: i < CRATES.length ? 0.105 : 0.12, a: i < CRATES.length ? 0 : Math.sin(i * 7) * 0.7, va: 0, hx: c.x, hy: c.y, heavy: i >= CRATES.length, thud: 0 }));
/** Physics arrives: a shove outward from the sub that sets everything loose tumbling. */
export function shove(cs: Crate[], from: V2) {
  for (const c of cs) { const dx = c.x - from.x, dy = c.y - from.y, d = Math.hypot(dx, dy) || 1, p = 2.6 / (1 + d * 0.8); c.vx += (dx / d) * p; c.vy += (dy / d) * p * 0.7 + 0.25; c.va += (dx > 0 ? -1 : 1) * p * 1.6; }
}

/** Loose things. Before physics they are bolted in place and the sub stops against them. After: wood floats
 *  back to its depth, clay sinks and lies on the floor, and both can be knocked about.
 *  pull: the gravity slider. 1 is the game's own, below 0 everything falls up, and above 2 even wood sinks.
 *  why circles and no engine: a dozen loose things and one sub never stack or hinge. */
export function stepCrates(cs: Crate[], s: Sub, real: number, time: number, pull = 1) {
  let knock = 0;
  for (const c of cs) {
    const dx = c.x - s.x, dy = c.y - s.y, d = Math.hypot(dx, dy) || 1e-4, gap = d - (c.r + SUB_R);
    if (gap < 0) {
      const nx = dx / d, ny = dy / d, vn = (s.vx - c.vx) * nx + (s.vy - c.vy) * ny;
      if (real > 0.5) {
        c.x -= nx * gap; c.y -= ny * gap;
        if (vn > 0) { c.vx += nx * vn * 1.3; c.vy += ny * vn * 1.3; s.vx -= nx * vn * 0.25; s.vy -= ny * vn * 0.25; c.va += (nx * s.vy - ny * s.vx) * 3; knock = Math.max(knock, vn); }
      } else {
        s.x += nx * gap; s.y += ny * gap;
        if (vn > 0) { s.vx -= nx * vn; s.vy -= ny * vn; }
      }
    }
    if (real > 0.5) {
      c.vy += (c.heavy ? -2.6 * pull : (c.hy - c.y) * 0.9 + Math.sin(time * 1.3 + c.hy * 9) * 0.16 - 2.2 * (pull - 1)) * STEP;
      const k = 1 - 1.1 * STEP;
      c.vx *= k; c.vy *= k; c.va *= k;
      c.x += c.vx * STEP; c.y += c.vy * STEP; c.a += c.va * STEP;
      const w = HALF - 0.2;
      if (Math.abs(c.x) > w) { c.x = clamp(c.x, -w, w); c.vx *= -0.5; }
      const lo = ground(c.x, PLANE_Z) + c.r, hi = -0.2;
      if (c.y < lo || c.y > hi) {
        if (c.y < lo) { c.thud = Math.max(c.thud, -c.vy); c.vx *= 0.93; if (c.heavy) { c.a += (Math.sign(c.a || 1) * 1.45 - c.a) * 0.08; c.va *= 0.8; } }   // clay comes to rest on its side
        c.y = clamp(c.y, lo, hi); c.vy *= -0.4;
      }
    } else if (c.x !== c.hx || c.y !== c.hy) { c.vx = c.vy = c.va = 0; c.x += (c.hx - c.x) * 0.08; c.y += (c.hy - c.y) * 0.08; c.a += (Math.sin(c.hx * 5) * 0.5 - c.a) * 0.08; }   // physics switched off again: back up they go
  }
  return knock;
}

/* -------------------------------------------------------------------- scroll */

/** Scroll position (0..1) at which each pickup, then the cabinet, is reached. */
export const MARKS = [0.17, 0.31, 0.45, 0.59, 0.72, 0.85];
/** Scrolling moves the sub along straight legs between pickups, eased at each one. */
export function scrollSpot(p: number): V2 {
  const pts = [START, ...PICKUPS], at = [0.06, ...MARKS];
  for (let i = 0; i < at.length - 1; i++) {
    if (p <= at[i + 1]) {
      const t = smooth(at[i], at[i + 1], p);
      return { x: lerp(pts[i].x, pts[i + 1].x, t), y: lerp(pts[i].y, pts[i + 1].y, t) };
    }
  }
  return pts[pts.length - 1];
}

/**
 * The block is sawn square only where there is water. The rock is broken: from the top of the land down, the corners are chewed off and the sides lean in.
 * Takes a point on one of the four cut faces and says where the broken rock really is. Under water nothing moves at ground level, so the water still meets it;
 * on dry land the top edge breaks in as well (world.ts pulls the land in with it), or the mountain would hang over like a beak.
 */
export function broken(x: number, y: number, z: number): [number, number, number] {
  const g = ground(x, z), land = smooth(0.02, 0.6, g), d = Math.max(g - y, land); if (d <= 0) return [x, y, z];
  const a = Math.abs(x) / HALF, b = Math.abs(z) / HALF, e = 0.3 * Math.min(1, Math.pow(d / 1.1, 1.3)), n = 1 / Math.max(e, 0.02);
  const chips = smooth(0, 0.25, d) * (0.05 * Math.abs(Math.sin(x * 2.9 + z * 2.3 + y * 2.2)) + 0.03 * Math.abs(Math.sin(x * 6.7 - z * 5.3 - y * 4.1)));
  const full = (Math.max(a, b) / Math.pow(Math.pow(a, n) + Math.pow(b, n), 1 / n)) * (1 - 0.05 * Math.min(d, 1.8) ** 2 - chips);
  let k = full; if (land < 1) for (let i = 0; i < 12 && ground(x * k, z * k) < y + Math.min(0.03, d / 2); i++) k = i < 11 ? k + (1 - k) * 0.35 : 1;   // beside a cliff: only as far in as there is rock, never out into the water
  k = lerp(k, full, land); return [x * k, y, z * k];
}
