// node src/shared/ui/life.check.mjs - ten minutes behind a page: every kind goes both ways, at its own speed, and stays in its water.
import assert from 'node:assert';
import { closed, spawn, step } from './life.ts';
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
for (const [W, H] of [[1440, 1460], [1440, 3600], [390, 6000]]) {
  const all = spawn(W, H, rnd), log = all.map(() => ({ right: 0, left: 0, sum: 0, n: 0, top: 0, seen: 0 })); let scares = 0;
  for (let t = 0; t < 600; t += 1 / 60) {
    const old = all.map((a) => a.x), was = all.map((a) => a.fear); step(all, W, H, 1 / 60, t, rnd);
    all.forEach((a, i) => {
      const l = log[i], v = Math.hypot(a.vx, a.vy), on = a.x > -a.w / 2 && a.x < W + a.w / 2; assert(Number.isFinite(a.x + a.y + a.beat + a.tilt), a.kind + ' lost');
      if (!on) return; l.seen++; l.sum += v; l.n++; l.top = Math.max(l.top, v); a.vx > 0 ? l.right++ : l.left++;
      assert(Math.abs(a.x - old[i]) < 8 || old[i] < 0 || old[i] > W, a.kind + ' jumped'); assert(a.y > 25 && a.y < H - 60, a.kind + ' left the water ' + a.y); if (!a.lead && was[i] < 0.5 && a.fear === 1) scares++;
    });
  }
  console.log(`${W}x${H}  scares ${scares}`); const seen = new Set();
  all.forEach((a, i) => { const l = log[i]; if (a.lead || seen.has(a.kind)) return; seen.add(a.kind); const r = l.right / l.n; console.log(' ', a.kind.padEnd(11), 'speed', (l.sum / l.n).toFixed(0).padStart(3), 'top', l.top.toFixed(0).padStart(3), ' to the right', (100 * r).toFixed(0) + '%', ' on screen', (100 * l.seen / 36000).toFixed(0) + '%'); assert(r > 0.15 && r < 0.85, a.kind + ' goes one way'); });
}
assert(closed(0) === 0 && closed(0.24) > 0.99 && closed(0.9) === 0); console.log('ok');
