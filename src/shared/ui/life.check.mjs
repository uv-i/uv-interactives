// node src/shared/ui/life.check.mjs - five minutes behind a page: every kind swims both ways and to and fro in depth, at its own speed, nose first, under water.
import assert from 'node:assert';
import { closed, isFish, isJelly, spawn, step, WAYS } from './life.ts';
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
for (const [name, sea] of [['contact', { half: 7.2, deep: 14.6, eye: -4.5 }], ['games', { half: 7.2, deep: 40, eye: -20 }], ['phone', { half: 2.8, deep: 85, eye: -30 }]]) {
  const all = spawn(sea, rnd), log = {}; let scares = 0, t = 0; for (; t < 30; t += 1 / 30) step(all, sea, 1 / 30, t, rnd);
  for (; t < 330; t += 1 / 30) {
    const was = all.map((a) => [a.x, a.y, a.z, a.fear]); step(all, sea, 1 / 30, t, rnd);
    all.forEach((a, i) => {
      const [x, y, z, f] = was[i], go = Math.hypot(a.x - x, a.y - y, a.z - z) * 30, l = (log[a.kind] ??= { n: 0, right: 0, near: 0, sum: 0, top: 0, seen: 0, zs: [9, -99] });
      assert(Number.isFinite(a.x + a.y + a.z + a.beat + a.roll), a.kind + ' lost'); assert(go < 4, `${a.kind} jumped ${go}`); assert(a.y < -0.3 && a.y > -sea.deep - 0.3, `${a.kind} left the water at ${a.y}`);
      if (isFish(a.kind) && f < 0.5 && a.fear > 0.85) scares++;
      l.n++; l.sum += go; l.top = Math.max(l.top, go); l.right += a.x > x; l.near += a.z > z; l.zs = [Math.min(l.zs[0], a.z), Math.max(l.zs[1], a.z)]; l.seen += Math.abs(a.x) < (sea.half * (12 - a.z)) / 12 + a.long / 2;
    });
  }
  console.log(name, all.length, 'animals, scares', scares);
  for (const [k, l] of Object.entries(log)) {
    const pc = (v) => (100 * v / l.n).toFixed(0).padStart(3) + '%'; console.log(' ', k.padEnd(11), 'speed', (l.sum / l.n).toFixed(2), 'top', l.top.toFixed(2), ' right', pc(l.right), ' toward you', pc(l.near), ' depth', l.zs.map((v) => v.toFixed(1)).join(' to '), ' in view', pc(l.seen));
    assert(l.right / l.n > 0.15 && l.right / l.n < 0.85, k + ' goes one way'); assert(l.seen / l.n > 0.45, k + ' is hardly ever there'); if (!isJelly(k)) assert(l.zs[1] - l.zs[0] > 3, k + ' stays at one depth');
  }
}
const order = ['banner', 'turtle', 'golden', 'hammerhead', 'shark'].map((k) => WAYS[k].cruise); assert(order.every((v, i) => !i || v > order[i - 1]));
assert(closed(0) === 0 && closed(0.24) > 0.99 && closed(0.9) === 0); console.log('ok');
