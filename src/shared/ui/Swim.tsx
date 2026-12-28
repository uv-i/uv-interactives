'use client';

import { useEffect, useRef } from 'react';

/**
 * Makes the animals behind the pages swim and the corals sway. One flat picture each, drawn in thin strips that are moved
 * along the same body wave as in the dive (flex() in dive/shaders.ts): sharks and fish beat side to side, the whale up and
 * down, turtles row, jellyfish pulse.
 * why not the 3D engine or rows of frames: this is 2 KB of code and one small picture per animal, and it stops off screen.
 */
type Draw = (c: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number, beat: number, amp: number) => void;
const TAIL = 0.1;   // empty room behind the tail, as a share of the picture's width

/** A swimmer facing right, nose fixed. `up` = a whale: the wave goes up and down instead of toward the viewer and away. */
const swimmer = (up: boolean): Draw => (c, img, W, H, beat, amp) => {
  const w = W / (1 + TAIL), h = (w * img.height) / img.width, N = w > 150 ? 40 : 18, dw = w / N, unit = w / 1.8, sw = img.width / N, shade: number[][] = [];
  let X = W, last = W;
  for (let i = N - 1; i >= 0; i--) {
    const x = -1 + (1.8 * i) / N, t = Math.min(1, Math.max(0, (0.45 - x) / 1.45)), a = (t * t * (3 - 2 * t)) ** 2 * amp, ph = beat + x * 1.7, turn = 1.7 * a * Math.cos(ph), off = a * Math.sin(ph);
    X -= dw * Math.cos(Math.min(1.2, Math.abs(turn) * (up ? 1 : 1.5)));
    const left = up ? X : Math.min(last - 0.3, X - off * unit * 0.22), tall = up ? 1 : 1 + off * 0.42;
    c.drawImage(img, i * sw, 0, sw, img.height, left, (H - h * tall) / 2 + (up ? off * unit : 0), last - left + 0.6, h * tall);
    if (!up && turn > 0.04) shade.push([left, last - left, turn]);
    last = left;
  }
  c.globalCompositeOperation = 'source-atop';   // the side turned away from the light
  for (const [x, wide, turn] of shade) { c.fillStyle = `rgba(16,12,80,${Math.min(0.4, turn * 0.5)})`; const l = Math.round(x); c.fillRect(l, 0, Math.round(x + wide) - l, H); }   // whole pixels, or the overlaps show as stripes
  c.globalCompositeOperation = 'source-over';
};
/** Turtle sheet: body, near flipper, far flipper as [x, y, width, height, where it sits]; then the height of each shoulder. */
const TURTLE = [[0, 0, 272, 82, 0, 0], [276, 0, 110, 106, 68, 62], [390, 0, 56, 93, 154, -44]], SHOULDER = [0, 66, 32];
const turtle: Draw = (c, img, W, H, beat) => {
  const s = W / 272, y0 = (H - 82 * s) / 2 - 1.5 * s * Math.sin(beat - 0.6), a = 0.55 * Math.sin(beat);
  for (const i of [2, 0, 1]) {
    const [x, y, w, h, X, Y] = TURTLE[i], k = i ? Math.sin(0.42 + (i === 1 ? a : -a)) / Math.sin(0.92) : 1;   // a flipper seen from a little above: long when down, edge-on when level
    c.setTransform(1, 0, 0, k, 0, y0 + SHOULDER[i] * s * (1 - k));
    c.drawImage(img, x, y, w, h, X * s, Y * s, w * s, h * s);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
};
/** The bell snaps shut and drifts open; everything under it follows late, more the further down it hangs. */
const jelly: Draw = (c, img, W, H, beat) => {
  const w = W / 1.3, h = (w * img.height) / img.width, step = Math.max(2, Math.round(h / 70)), kick = Math.round((H - h) * (0.5 - 0.5 * Math.max(0, Math.sin(beat - 0.5)) ** 2));
  for (let y = 0; y < h; y += step) {
    const low = (1.35 * y) / h, q = Math.max(0, Math.sin(beat - low * 3)) ** 2, k = 1 - q * (low < 0.3 ? 0.26 * Math.min(1, low / 0.16) : 0.16), sway = w * 0.2 * Math.max(0, low - 0.2) * Math.sin(beat * 0.6 - low * 5);
    c.drawImage(img, 0, (y / h) * img.height, img.width, (step / h) * img.height, (W - w * k) / 2 + sway, y + kick, w * k, step);
  }
};
/** Coral sheets: [width, height, pieces], a piece being [x, y, width, height, where it sits, how much it gives to the water]. Hard corals give none. */
const REEF: Record<string, [number, number, number[][]]> = {
  reef1: [960, 254, [[0, 0, 264, 218, 534, 0, 1], [267, 0, 264, 204, 337, 28, 0], [534, 0, 247, 218, 70, 18, 0.45], [784, 0, 87, 97, 754, 143, 0], [874, 0, 100, 62, 0, 175, 0], [0, 221, 110, 70, 850, 166, 0], [113, 221, 150, 87, 245, 164, 0], [266, 221, 128, 151, 577, 96, 1.4], [397, 221, 163, 115, 438, 129, 0.9], [563, 221, 118, 72, 348, 182, 0]]],
  reef2: [960, 307, [[0, 0, 276, 280, 410, 0, 0.45], [279, 0, 289, 230, 87, 36, 1], [571, 0, 169, 192, 692, 96, 1.4], [743, 0, 137, 94, 823, 175, 0], [0, 283, 164, 115, 0, 164, 0.9], [167, 283, 207, 130, 228, 153, 0], [377, 283, 202, 114, 529, 193, 0], [582, 283, 131, 80, 421, 216, 0]]],
};
const reef = (name: string): Draw => (c, img, W, H, beat) => {
  const [full, , parts] = REEF[name], s = W / full;
  for (const [x, y, w, h, X, Y, give] of parts) {
    if (!give) { c.drawImage(img, x, y, w, h, X * s, Y * s, w * s, h * s); continue; }
    for (let i = 0, n = 24; i < n; i++) {   // bent like a blade of grass: the foot stays, the tip travels
      const a = Math.round((Y + (h * i) / n) * s), b = Math.round((Y + (h * (i + 1)) / n) * s), up = 1 - i / n;
      c.drawImage(img, x, y + (h * i) / n, w, h / n, (X + give * 15 * up * up * (Math.sin(beat - X * 0.006 - up * 0.7) + 0.35 * Math.sin(beat * 2.3 + X))) * s, a, w * s, b - a);
    }
  }
};
/** Per animal: how to draw it, how fast it beats (radians a second), how wide, and the canvas's height as a share of its width. */
export const MOVES: Record<string, { draw: Draw; speed: number; amp: number; tall: number }> = {
  shark: { draw: swimmer(false), speed: 3.3, amp: 0.42, tall: 0.42 }, hammerhead: { draw: swimmer(false), speed: 3, amp: 0.42, tall: 0.43 }, whale: { draw: swimmer(true), speed: 1.7, amp: 0.2, tall: 0.5 },
  golden: { draw: swimmer(false), speed: 8, amp: 0.5, tall: 0.75 }, banner: { draw: swimmer(false), speed: 7, amp: 0.45, tall: 1.1 }, sweetlips: { draw: swimmer(false), speed: 8.5, amp: 0.5, tall: 0.52 },
  turtle: { draw: turtle, speed: 2.1, amp: 1, tall: 0.8 }, jelly: { draw: jelly, speed: 2.4, amp: 1, tall: 2.3 }, spotjelly: { draw: jelly, speed: 2.9, amp: 1, tall: 2 },
  reef1: { draw: reef('reef1'), speed: 1.1, amp: 1, tall: 254 / 960 }, reef2: { draw: reef('reef2'), speed: 1, amp: 1, tall: 307 / 960 },
};

export function Swim() {
  const here = useRef<HTMLElement>(null);
  useEffect(() => {
    const all = [...here.current!.parentElement!.querySelectorAll<HTMLCanvasElement>('canvas[data-swim]')], seen = new Set<HTMLCanvasElement>(), pics: Record<string, HTMLImageElement> = {};
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, sharp = Math.min(1.6, devicePixelRatio || 1);
    const at = new Map(all.map((c, i) => [c, { move: MOVES[c.dataset.swim!], beat: i * 1.7, seed: i * 2.3 }]));
    const paint = (c: HTMLCanvasElement, dt: number) => {
      const me = at.get(c)!, { move, seed } = me, img = pics[c.dataset.swim!]; if (!img?.complete || !img.naturalWidth) return;
      if (!c.dataset.ready) { c.width = Math.round(c.offsetWidth * sharp); c.height = Math.round(c.width * move.tall); c.dataset.ready = '1'; }
      me.beat += dt * move.speed * (1 + 0.4 * Math.sin(now / 1700 + seed));   // a few strong beats, then an easier stretch
      const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); move.draw(g, img, c.width, c.height, me.beat, move.amp);
    };
    let now = 0, last = 0, raf = 0;
    const tick = (t: number) => { raf = seen.size ? requestAnimationFrame(tick) : 0; if (t - last < 28) return; const dt = Math.min(0.1, (t - last) / 1000); last = now = t; seen.forEach((c) => paint(c, dt)); };   // about 30 a second is plenty here
    const eye = new IntersectionObserver((list) => {
      for (const { target, isIntersecting } of list) {
        const c = target as HTMLCanvasElement, name = c.dataset.swim!; if (!isIntersecting) { seen.delete(c); continue; }
        if (!pics[name]) { const img = pics[name] = new Image(); img.src = `/sea/${name}.webp`; if (still) img.onload = () => all.forEach((o) => o.dataset.swim === name && paint(o, 0)); }
        if (!still) seen.add(c);
      }
      if (seen.size && !raf) raf = requestAnimationFrame(tick);
    }, { rootMargin: '150px' });
    all.forEach((c) => eye.observe(c));
    return () => { eye.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return <i ref={here} hidden />;
}
