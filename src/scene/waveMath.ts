import { storm, STORM_WAVE_GAIN } from '@/scene/storm/stormState';

/**
 * CPU copy of the ocean's wave height (mirrors the GLSL in Ocean.tsx) so
 * floating things — boats, the ship — sit on the rendered surface.
 * Change the GLSL and you must change this, or hulls leave the water.
 */
function fract(x: number) { return x - Math.floor(x); }
function hash(px: number, py: number) {
  return fract(Math.sin(px * 127.1 + py * 311.7) * 43758.5453123);
}
function mix(a: number, b: number, t: number) { return a + (b - a) * t; }
function vnoise(px: number, py: number) {
  const ix = Math.floor(px), iy = Math.floor(py);
  let fx = fract(px), fy = fract(py);
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  return mix(mix(hash(ix,iy), hash(ix+1,iy), fx), mix(hash(ix,iy+1), hash(ix+1,iy+1), fx), fy);
}
function fbm(px: number, py: number) {
  let v = 0, a = 0.5, x = px, y = py;
  for (let i = 0; i < 4; i++) { v += a * vnoise(x, y); x=x*2.02+13.1; y=y*2.02+7.3; a*=0.5; }
  return v;
}
function gerstnerY(px: number, py: number, dx: number, dy: number, steep: number, wl: number, speed: number, t: number) {
  const k = 6.2831853 / wl;
  const c = Math.sqrt(9.8 / k);
  const len = Math.hypot(dx, dy);
  const f = k * (dx/len * px + dy/len * py - c * t * speed);
  return (steep / k) * Math.sin(f);
}

/**
 * The open-sea wave trains: [dir x, dir y, steepness, wavelength, speed].
 * Directions are in ocean-plane coords (x = world x, y = -world z).
 * Ocean.tsx generates its GLSL from this list (surface AND shading), so the
 * shader and the boats cannot disagree.
 *
 * The two long trains roll toward the hero camera (which sits at world +z,
 * a touch left), so from there their crests lie ACROSS the screen, like surf
 * seen from a beach. why: aimed sideways (+x, as before) the crests ran away
 * from the viewer and read as vertical stripes.
 */
export const WAVE_TRAINS: [number, number, number, number, number][] = [
  [-0.09, -1.0, 0.16, 14.0, 0.9],
  [ 0.32, -1.0, 0.05,  9.0, 1.2],
  [-0.55, -0.8, 0.03,  5.5, 1.5],
  [ 0.8,  -0.4, 0.02,  3.2, 1.9],
];

/**
 * Islands as ellipses at the waterline: [centre x, centre z, radius x, radius z],
 * world units. Ocean.tsx builds its GLSL from this list, so shader and boats
 * always agree. Measured from islands.glb; the last is the volcano rock (an estimate).
 * ponytail: hand-measured — re-measure if the islands move or are re-exported.
 * Upgrade path: a baked distance-to-shore texture.
 */
export const SHORES: [number, number, number, number][] = [
  [ 12.2,  -6.2,  7.2,  5.1],
  [ 20.5, -11.2,  5.0,  5.0],
  [  3.4,   3.4, 10.7,  9.6],
  [-15.7,   3.9, 11.5,  8.7],
  [ 29.0,   0.1,  4.0,  3.3],
  [-28.2,  -2.0,  5.9,  4.8],
  [  2.7,  -6.0,  5.9,  4.9],
  [-15.4, -28.4,  8.0,  8.0],
];

/** Ring waves spreading out from the nearest shore (mirrors shoreRing in Ocean.tsx): [strength, phase]. */
function shoreRing(x: number, z: number, t: number): [number, number] {
  let dS = 1000;
  for (const [cx, cz, rx, rz] of SHORES) {
    const d = (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
    if (d < dS) dS = d;
  }
  if (dS >= 30) return [0, 0];
  const fade = Math.min(1, Math.max(0, (30 - dS) / 10));
  const w = Math.exp(-Math.max(dS, 0) / 9) * fade * fade * (3 - 2 * fade) * storm.amount;
  return [w, 1.25 * dS - t * 1.7 + (vnoise(x * 0.15, z * 0.15) - 0.5) * 3];
}

/** Wave height at the ocean plane's local (x, y) — exactly what the vertex shader computes for a vertex there. */
function waveHeight(wx: number, wz: number, t: number): number {
  const warpX = fbm(wx * 0.05,       wz * 0.05 + t * 0.02);
  const warpZ = fbm(wx * 0.05 + 5.2, wz * 0.05 - t * 0.015);
  const gx = wx + (warpX - 0.5) * 8;
  const gz = wz + (warpZ - 0.5) * 8;
  let h = 0;
  for (const [dx, dy, steep, wl, speed] of WAVE_TRAINS) h += gerstnerY(gx, gz, dx, dy, steep, wl, speed, t);
  const chop = fbm(gx * 0.16 + t * 0.16, gz * 0.16 + t * 0.04) * 0.65
             + fbm(gx * 0.42 - t * 0.09, gz * 0.42 + t * 0.05) * 0.30;
  h += (chop - 0.5) * 0.5;
  const [rw, rph] = shoreRing(wx, -wz, t);   // plane-local y = -world z
  h = h * (1 - 0.55 * rw) + 0.3 * rw * Math.sin(rph);
  return h * (1 + storm.amount * STORM_WAVE_GAIN); // mirrors Ocean.tsx storm gain
}

/* ── The ocean as it is actually drawn ───────────────────────────────────── */

/** Ocean plane edge length, world units. */
export const OCEAN_SIZE = 1500;

/** Ocean mesh resolution per quality tier. Shared with ArchipelagoScene. */
export function oceanSegments(tier: 'high' | 'medium' | 'low'): number {
  return tier === 'high' ? 90 : tier === 'medium' ? 64 : 40;
}

/**
 * The ocean mesh is NOT an even grid: rows and columns are packed tight round
 * the islands (a vertex every ~2-5 units, enough to show the 9-14 unit swell
 * as real geometry) and stretch out toward the horizon, where it is all fog.
 * why not just more segments: an even grid that fine is ~500k vertices, and
 * the vertex shader is the expensive one.
 *
 * Maps an even-grid coordinate (-half..half) to where that row/column sits.
 */
const WARP_LINEAR = 0.12;
export function oceanWarp(c: number): number {
  const u = c / (OCEAN_SIZE / 2);
  return (OCEAN_SIZE / 2) * (WARP_LINEAR * u + (1 - WARP_LINEAR) * u * u * u * u * u);
}
/** Inverse of oceanWarp (bisection — it is monotonic). */
function oceanUnwarp(x: number): number {
  let lo = -OCEAN_SIZE / 2, hi = OCEAN_SIZE / 2;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (oceanWarp(mid) < x) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The ocean shader's clock. Ocean.tsx writes it every frame; floating things read it. */
export const oceanClock = { t: 0 };

// one frame's vertex heights, so the 3-4 samples a boat takes share their corners
const cornerCache = new Map<number, number>();
let cacheT = -1;

/**
 * Height of the DRAWN water surface at world (x, z).
 *
 * why not just waveHeight(x, z): the ocean mesh is only so fine (a vertex
 * every 2-5 units near the islands, far more further out). The shader moves only those vertices; between them the surface
 * is a flat triangle. The exact wave formula at a boat's position can be a
 * metre above or below that triangle — boats sank or hovered. So: compute the
 * same vertex heights the GPU does and interpolate across the same triangle.
 */
export function surfaceHeight(wx: number, wz: number, segments: number): number {
  const t = oceanClock.t;
  if (t !== cacheT) { cornerCache.clear(); cacheT = t; }
  const cell = OCEAN_SIZE / segments;
  const half = OCEAN_SIZE / 2;
  // plane local coords: x = world x, y = -world z (the mesh is rotated -90° about X)
  const ix = Math.min(segments - 1, Math.max(0, Math.floor((oceanUnwarp(wx) + half) / cell)));
  const iy = Math.min(segments - 1, Math.max(0, Math.floor((half - oceanUnwarp(-wz)) / cell)));
  // where this cell's edges really are, after the warp
  const colX = (cx: number) => oceanWarp(-half + cx * cell);
  const rowY = (cy: number) => oceanWarp(half - cy * cell);
  const x0 = colX(ix), y0 = rowY(iy);
  const u = (wx - x0) / (colX(ix + 1) - x0);
  const v = (y0 + wz) / (y0 - rowY(iy + 1));
  const corner = (cx: number, cy: number) => {
    const key = cx * 4096 + cy;
    let h = cornerCache.get(key);
    if (h === undefined) {
      h = waveHeight(colX(cx), rowY(cy), t);
      cornerCache.set(key, h);
    }
    return h;
  };
  // PlaneGeometry splits each cell along the b-d diagonal: (a,b,d) and (b,c,d)
  const b = corner(ix, iy + 1), d = corner(ix + 1, iy);
  if (u + v <= 1) {
    const a = corner(ix, iy);
    return a + u * (d - a) + v * (b - a);
  }
  const c = corner(ix + 1, iy + 1);
  return c + (1 - u) * (b - c) + (1 - v) * (d - c);
}

/** Self-check: throws if oceanWarp and its inverse disagree. Call it from a dev console or a scratch script. */
export function checkOceanWarp() {
  for (const x of [-700, -120, -33, -1.5, 0, 0.7, 12, 29, 300, 749]) {
    const back = oceanWarp(oceanUnwarp(x));
    if (Math.abs(back - x) > 1e-3) throw new Error(`oceanWarp round trip failed at ${x}: ${back}`);
  }
}
