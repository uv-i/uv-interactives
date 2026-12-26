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

/** Water surface height at world (x, z). `t` must advance like the ocean's uTime. */
export function waveHeight(wx: number, wz: number, t: number): number {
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
