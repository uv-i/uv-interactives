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

/** Wave height at the ocean plane's local (x, y) — exactly what the vertex shader computes for a vertex there. */
function waveHeight(wx: number, wz: number, t: number): number {
  const warpX = fbm(wx * 0.05,       wz * 0.05 + t * 0.02);
  const warpZ = fbm(wx * 0.05 + 5.2, wz * 0.05 - t * 0.015);
  const gx = wx + (warpX - 0.5) * 8;
  const gz = wz + (warpZ - 0.5) * 8;
  let h = gerstnerY(gx, gz,  1.0,  0.25, 0.16, 14.0, 0.9, t)
        + gerstnerY(gx, gz, -0.7,  1.0,  0.05,  9.0, 1.2, t)
        + gerstnerY(gx, gz,  0.6, -0.85, 0.03,  5.5, 1.5, t)
        + gerstnerY(gx, gz, -0.3, -0.6,  0.02,  3.2, 1.9, t);
  const chop = fbm(gx * 0.16 + t * 0.16, gz * 0.16 + t * 0.04) * 0.65
             + fbm(gx * 0.42 - t * 0.09, gz * 0.42 + t * 0.05) * 0.30;
  h += (chop - 0.5) * 0.5;
  return h * (1 + storm.amount * STORM_WAVE_GAIN); // mirrors Ocean.tsx storm gain
}

/* ── The ocean as it is actually drawn ───────────────────────────────────── */

/** Ocean plane edge length, world units. */
export const OCEAN_SIZE = 1500;

/** Ocean mesh resolution per quality tier. Shared with ArchipelagoScene. */
export function oceanSegments(tier: 'high' | 'medium' | 'low'): number {
  return tier === 'high' ? 90 : tier === 'medium' ? 64 : 40;
}

/** The ocean shader's clock. Ocean.tsx writes it every frame; floating things read it. */
export const oceanClock = { t: 0 };

// one frame's vertex heights, so the 3-4 samples a boat takes share their corners
const cornerCache = new Map<number, number>();
let cacheT = -1;

/**
 * Height of the DRAWN water surface at world (x, z).
 *
 * why not just waveHeight(x, z): the ocean mesh is coarse (a vertex every
 * 17-37 units). The shader moves only those vertices; between them the surface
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
  const fx = (wx + half) / cell;
  const fy = (half + wz) / cell;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const u = fx - ix, v = fy - iy;
  const corner = (cx: number, cy: number) => {
    const key = cx * 4096 + cy;
    let h = cornerCache.get(key);
    if (h === undefined) {
      h = waveHeight(-half + cx * cell, half - cy * cell, t);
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
