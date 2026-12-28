'use client';

import { useEffect, useRef } from 'react';

type Draw = (c: CanvasRenderingContext2D, img: HTMLImageElement, W: number, beat: number) => void;
/** Coral sheets: [width, height, pieces], a piece being [x, y, width, height, where it sits, how much it gives to the water]. Hard corals give none. */
const REEF: Record<string, [number, number, number[][]]> = {
  reef1: [960, 254, [[0, 0, 264, 218, 534, 0, 1], [267, 0, 264, 204, 337, 28, 0], [534, 0, 247, 218, 70, 18, 0.45], [784, 0, 87, 97, 754, 143, 0], [874, 0, 100, 62, 0, 175, 0], [0, 221, 110, 70, 850, 166, 0], [113, 221, 150, 87, 245, 164, 0], [266, 221, 128, 151, 577, 96, 1.4], [397, 221, 163, 115, 438, 129, 0.9], [563, 221, 118, 72, 348, 182, 0]]],
  reef2: [960, 307, [[0, 0, 276, 280, 410, 0, 0.45], [279, 0, 289, 230, 87, 36, 1], [571, 0, 169, 192, 692, 96, 1.4], [743, 0, 137, 94, 823, 175, 0], [0, 283, 164, 115, 0, 164, 0.9], [167, 283, 207, 130, 228, 153, 0], [377, 283, 202, 114, 529, 193, 0], [582, 283, 131, 80, 421, 216, 0]]],
};
const reef = (name: string): Draw => (c, img, W, beat) => {
  const [full, , parts] = REEF[name], s = W / full;
  for (const [x, y, w, h, X, Y, give] of parts) {
    if (!give) { c.drawImage(img, x, y, w, h, X * s, Y * s, w * s, h * s); continue; }
    for (let i = 0, n = 24; i < n; i++) {   // bent like a blade of grass: the foot stays, the tip travels
      const a = Math.round((Y + (h * i) / n) * s), b = Math.round((Y + (h * (i + 1)) / n) * s), up = 1 - i / n;
      c.drawImage(img, x, y + (h * i) / n, w, h / n, (X + give * 15 * up * up * (Math.sin(beat - X * 0.006 - up * 0.7) + 0.35 * Math.sin(beat * 2.3 + X))) * s, a, w * s, b - a);
    }
  }
};
/** Corals: one flat sheet each, painted here. Animals: real 3D (shoal.ts), fetched only when the page has finished loading and the browser is idle. */
export function Swim() {
  const reefs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = reefs.current!.parentElement!, still = matchMedia('(prefers-reduced-motion: reduce)').matches, sharp = Math.min(1.6, devicePixelRatio || 1);
    let raf = 0, last = 0, gone = false, stop = () => {};
    const sheets = [...reefs.current!.querySelectorAll('canvas')].map((c) => { const name = c.dataset.swim!, img = new Image(); img.src = `/sea/${name}.webp`; if (still) img.onload = () => paint(0); return { c, img, name }; });
    function paint(t: number) {
      sheets.forEach(({ c, img, name }, i) => {
        if (!img.naturalWidth) return; const W = Math.round(c.offsetWidth * sharp), H = Math.round((W * REEF[name][1]) / REEF[name][0]); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
        const g = c.getContext('2d')!; g.clearRect(0, 0, W, H); reef(name)(g, img, W, t / 900 + i * 2);
      });
    }
    const frame = (t: number) => { raf = requestAnimationFrame(frame); if (t - last > 28 && host.getBoundingClientRect().bottom < innerHeight + 400) { last = t; paint(t); } };
    if (!still) raf = requestAnimationFrame(frame);

    const fetchAnimals = () => import('./shoal').then(({ shoal }) => shoal()).then((s) => { if (gone) return; const sea = s.start(host, still); stop = sea.stop; if (location.search.includes('debug')) Object.assign(window, { sea, points: s.points }); }).catch(() => {});   // no WebGL: a sea with corals and bubbles
    const soon = () => ('requestIdleCallback' in window ? requestIdleCallback(fetchAnimals, { timeout: 2500 }) : setTimeout(fetchAnimals, 600));
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
    return () => { gone = true; cancelAnimationFrame(raf); removeEventListener('load', soon); stop(); };
  }, []);
  return <div ref={reefs}>{['reef1', 'reef2'].map((n) => <canvas key={n} className={`sea-reef ${n}`} data-swim={n} />)}</div>;
}
