// node src/arcade/sim.check.mjs
import assert from 'node:assert';
import * as S from './sim.ts';

const seeded = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const run = (g, secs) => { for (let i = 0; i < secs / S.STEP; i++) S.step(g); };
// How deep the worst overlap is, as a share of the smaller animal.
const sunk = (g) => { let m = 0; g.pieces.forEach((a, i) => g.pieces.slice(i + 1).forEach((b) => { m = Math.max(m, (a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y)) / Math.min(a.r, b.r)); })); return m; };
const inside = (g) => g.pieces.every((p) => Number.isFinite(p.x + p.y + p.a) && Math.abs(p.x) < S.HALF - p.r + 0.12 && p.y > p.r - 0.12);

// Two of a kind become the next one up, and pay for it.
{ const g = S.newGame(seeded(1)); g.held = 2; S.aim(g, 0); S.drop(g); run(g, 1); g.held = 2; S.aim(g, 0.1); S.drop(g); run(g, 1);
  assert.deepEqual(g.pieces.map((p) => p.l), [3]); assert.equal(g.score, 6); }
// The clock waits for the first drop.
{ const g = S.newGame(seeded(2)); run(g, 3); assert.equal(g.left, S.ROUND); S.drop(g); run(g, 3); assert(Math.abs(g.left - 57) < 0.05); }
// Twelve different animals, left alone, come to rest inside the box.
{ const g = S.newGame(seeded(3)); for (let l = 0; l < 9; l++) { g.held = l; S.aim(g, (l % 3 - 1) * 1.8); S.drop(g); run(g, 0.7); }
  run(g, 5); const v = Math.max(...g.pieces.map((p) => Math.hypot(p.vx, p.vy))); assert(inside(g)); assert(v < 0.25, `still moving at ${v}`); assert(sunk(g) < 0.12, `sunk ${sunk(g)}`); }

/** A player. `care` 1 picks the best spot it can see, 0 drops anywhere. */
function play(seed, care, wait) {
  const r = seeded(seed), g = S.newGame(seeded(seed + 999)); let think = 0, peak = 0;
  while (!g.done) {
    if (g.held !== null && (think += S.STEP) > wait) {
      think = 0; let x = (r() * 2 - 1) * 3;
      if (r() < care) {
        let bestV = -1e9;
        for (let i = 0; i < 24; i++) {
          const cx = S.clampX(g.held, -3 + i * 0.26); let top = 0, on = null;
          for (const p of g.pieces) { const d = Math.abs(p.x - cx), rr = p.r + S.radius(g.held); if (d < rr) { const y = p.y + Math.sqrt(rr * rr - d * d); if (y > top) { top = y; on = p; } } }
          const v = (on && on.l === g.held ? 6 : 0) - top - (on ? Math.abs(on.l - g.held) * 0.3 : 0); if (v > bestV) { bestV = v; x = cx; }
        }
        x += (r() - 0.5) * 0.3;
      }
      S.aim(g, x); S.drop(g);
    }
    S.step(g); g.events.length = 0; peak = Math.max(peak, g.pieces.length); assert(inside(g), 'an animal left the box');
  }
  return { best: g.best, score: g.score, full: g.full, t: S.ROUND - g.left, peak };
}
const t0 = performance.now(), N = 40;
for (const [who, care, wait] of [['careless', 0, 0.35], ['ordinary', 0.7, 0.55], ['good', 1, 0.3], ['fast and good', 1, 0.05]]) {
  const all = Array.from({ length: N }, (_, i) => play(i * 77 + 5, care, wait)), sizes = all.map((a) => a.best).sort((a, b) => a - b);
  console.log(who.padEnd(14), 'usual', S.NAMES[sizes[N / 2]].padEnd(9), 'worst', S.NAMES[sizes[0]].padEnd(8), 'best', S.NAMES[sizes[N - 1]].padEnd(9), 'elephants', sizes.filter((s) => s === S.TOP).length, 'board full', all.filter((a) => a.full).length, 'score', Math.round(all.reduce((a, b) => a + b.score, 0) / N), 'most on board', Math.max(...all.map((a) => a.peak)));
}
console.log('ok,', Math.round(performance.now() - t0), 'ms');
