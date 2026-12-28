'use client';

import { useEffect, useRef } from 'react';
import { closed, LIFE, spawn, step, type Kind } from './life';

/**
 * Draws the animals behind the pages, and the corals. How they move is in life.ts. One flat picture each, drawn in thin strips
 * that follow the same body wave as in the dive (flex() in dive/shaders.ts): sharks and fish beat side to side, the whale up
 * and down, turtles row, jellyfish squeeze.
 * why not the 3D engine or rows of frames: this is a few KB of code and one small picture per animal, and it draws only what is on screen.
 */
type Draw = (c: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number, beat: number, amp: number, vy?: number) => void;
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
/** The bell squeezes shut, which is what moves it, then opens wide again. Arms and tentacles are pulled along behind: stretched on the push, spreading as it sinks. */
const jelly = (bell: number): Draw => (c, img, W, H, beat, amp, vy = 0) => {
  const w = W / 1.4, h = (w * img.height) / img.width, now = closed(beat) * amp, pull = Math.max(-1, Math.min(1, -vy / 28));
  const hB = bell * h * (0.92 + 0.36 * now), hT = (1 - bell) * h * (1 + 0.16 * pull), top = 2, rim = 1.13 - 0.5 * now, dome = 1 - 0.14 * now, row = Math.max(1, Math.round(W / 90));
  for (let y = 0; y < Math.min(H - top, hB + hT); y += row) {
    const in1 = y / hB, u = (y - hB) / hT, v = in1 < 1 ? in1 * bell : bell + u * (1 - bell);
    const k = in1 < 1 ? dome + (rim - dome) * in1 ** 1.6 : (rim + (1.05 - 0.4 * closed(beat - 0.12 - u * 0.3) * amp - 0.12 * pull - rim) * Math.min(1, u * 2.5));   // the squeeze runs down the tentacles, late
    c.drawImage(img, 0, v * img.height, img.width, Math.min(img.height * (1 - v), (row / (in1 < 1 ? hB / bell : hT / (1 - bell))) * img.height), (W - w * k) / 2, top + y, w * k, row);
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
/** Per animal: how to draw it, how big a tail stroke, and its canvas's height as a share of the width. */
const LOOKS: Record<Kind, { draw: Draw; amp: number; tall: number }> = {
  shark: { draw: swimmer(false), amp: 0.4, tall: 0.42 }, hammerhead: { draw: swimmer(false), amp: 0.42, tall: 0.43 }, whale: { draw: swimmer(true), amp: 0.2, tall: 0.5 },
  golden: { draw: swimmer(false), amp: 0.42, tall: 0.75 }, banner: { draw: swimmer(false), amp: 0.4, tall: 1.1 }, sweetlips: { draw: swimmer(false), amp: 0.42, tall: 0.52 },
  turtle: { draw: turtle, amp: 1, tall: 0.8 }, jelly: { draw: jelly(0.205), amp: 1, tall: 2.35 }, spotjelly: { draw: jelly(0.265), amp: 1, tall: 2.15 },
};
const SHOAL = LIFE.flatMap(({ kind, w }) => w.map((width) => ({ kind, width })));

export function Swim() {
  const first = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const sea = first.current!.parentElement!, still = matchMedia('(prefers-reduced-motion: reduce)').matches, sharp = Math.min(1.6, devicePixelRatio || 1), small = innerWidth <= 700 ? 0.7 : 1;
    const pics: Record<string, HTMLImageElement> = {}, pic = (n: string) => { if (!pics[n]) { pics[n] = new Image(); pics[n].src = `/sea/${n}.webp`; if (still) pics[n].onload = () => frame(performance.now()); } return pics[n].complete && pics[n].naturalWidth ? pics[n] : null; };
    const bodies = [...sea.querySelectorAll<HTMLCanvasElement>('.sea-one')], reefs = [...sea.querySelectorAll<HTMLCanvasElement>('.sea-reef')];
    const all = spawn(sea.offsetWidth, sea.offsetHeight); all.forEach((a) => { a.w *= small; a.off[0] *= small; a.off[1] *= small; });
    const paint = (c: HTMLCanvasElement, img: HTMLImageElement, wide: number, tall: number, go: (g: CanvasRenderingContext2D) => void) => {
      const W = Math.round(wide * sharp), H = Math.round(W * tall); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const g = c.getContext('2d')!; g.clearRect(0, 0, W, H); go(g);
    };
    let last = 0, drawn = 0, raf = 0;
    function frame(t: number) {
      const box = sea.getBoundingClientRect(), dt = still ? 0 : Math.min(0.05, (t - last) / 1000), draw = still || t - drawn > 28; last = t; if (draw) drawn = t;   // moves every frame, redraws about 30 times a second
      if (dt) step(all, box.width, box.height, dt, t / 1000);
      all.forEach((a, i) => {
        const c = bodies[i], look = LOOKS[a.kind], on = a.y + box.top > -260 && a.y + box.top < innerHeight + 260 && a.x > -a.w * 0.7 && a.x < box.width + a.w * 0.7, img = on && pic(a.kind);
        c.style.visibility = img ? 'visible' : 'hidden'; if (!img) return;
        const flat = a.kind === 'jelly' || a.kind === 'spotjelly', face = flat ? 1 : Math.abs(a.face) < 0.12 ? (a.face < 0 ? -0.12 : 0.12) : a.face;
        c.style.transform = `translate3d(${(a.x - a.w / 2).toFixed(1)}px,${(a.y - (a.w * look.tall) / 2).toFixed(1)}px,0) scaleX(${face.toFixed(3)}) rotate(${a.tilt.toFixed(3)}rad)`;
        if (draw) paint(c, img, a.w, look.tall, (g) => look.draw(g, img, c.width, c.height, a.beat, look.amp * (flat ? Math.min(1, a.push) : a.kind === 'turtle' ? 1 : a.push), a.vy));
      });
      if (draw && box.bottom < innerHeight + 400) reefs.forEach((c, i) => { const n = c.dataset.swim!, img = pic(n); if (img) paint(c, img, c.offsetWidth, REEF[n][1] / REEF[n][0], (g) => reef(n)(g, img, c.width, c.height, t / 900 + i * 2, 1)); });
      if (!still) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame((t) => { last = t; frame(t); });
    if (still) addEventListener('scroll', onScroll, { passive: true });
    function onScroll() { frame(performance.now()); }
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', onScroll); };
  }, []);
  return <>{SHOAL.map(({ kind, width }, i) => <canvas key={i} ref={i ? undefined : first} className="sea-one" data-swim={kind} style={{ width: `calc(${width}px * var(--small, 1))` }} />)}</>;
}
