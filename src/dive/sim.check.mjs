// node src/dive/sim.check.mjs
import assert from 'node:assert';
import * as S from './sim.ts';

const go = (feel, frames, input, from) => {
  const s = S.newSub(from ?? { x: -2, y: -2 });
  for (let i = 0; i < frames; i++) S.stepSub(s, input, feel, i * S.STEP);
  return s;
};
const right = { x: 1, y: 0, dash: false }, none = { x: 0, y: 0, dash: false };

// Quick to answer in both feels: half of top speed inside a quarter second.
for (const f of [S.FEEL_GREY, S.FEEL_REAL]) assert(go(f, 15, right).vx > 0.5 * go(f, 150, right, { x: -2.6, y: -2 }).vx * 0.99 || go(f, 15, right).vx > 0.7);
// Physics glides after release, grey stops dead.
const coast = (f) => { const s = go(f, 60, right); const x = s.x; for (let i = 0; i < 60; i++) S.stepSub(s, none, f, 0); return s.x - x; };
assert(coast(S.FEEL_REAL) > 3 * coast(S.FEEL_GREY));
// Never leaves the water, even when dashed into every wall.
for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1]]) {
  const s = go(S.FEEL_REAL, 600, { x, y, dash: true });
  assert(Math.abs(s.x) < S.HALF && s.y < -0.3 && s.y > S.ground(s.x, S.PLANE_Z));
}
// Every pickup is in open water, and reachable by steering straight at it.
let s = S.newSub(), secs = 0;
const crates = S.newCrates();
for (const [i, p] of S.PICKUPS.entries()) {
  assert(p.y > S.ground(p.x, S.PLANE_Z) + S.SUB_R + 0.12, `pickup ${i} is in the floor`);
  let n = 0;
  while (Math.hypot(p.x - s.x, p.y - s.y) > 0.42) {
    S.stepSub(s, { x: p.x - s.x, y: p.y - s.y, dash: false }, S.mixFeel(i ? 1 : 0), n * S.STEP);
    S.stepCrates(crates, s, i ? 1 : 0, n * S.STEP);
    assert(++n < 600, `pickup ${i} not reached in 10 s`);
  }
  secs += n * S.STEP;
  console.log(`pickup ${i}: ${(n * S.STEP).toFixed(1)} s`);
}
// The footpath: dry, never steeper than a person can walk, lying on the ground, and it reaches both doors and the jetty.
for (const [i, [x, y, z]] of S.PATH.entries()) {
  assert(y > 0.15 && Math.abs(S.ground(x, z) - y) < 0.01, `path leaves the ground at ${x}, ${z}`);
  if (i) { const [a, b, c] = S.PATH[i - 1]; assert(Math.abs(y - b) / Math.hypot(x - a, z - c) < 0.65, `path too steep at ${x}, ${z}`); }
}
for (const [x, z, r] of [[S.HOUSE.x, S.HOUSE.z, 0.32], [S.LIGHTHOUSE.x, S.LIGHTHOUSE.z, 0.5], [-0.95, -1.1, 0.1]]) assert(S.toPath(x, z).d < r);
// Standing stones need ground under both ends, or they hang off a ledge.
// Whether a cliff covers the word has to be looked at: the drawn rock is coarser than ground() and bulges past it.
for (const [kind, x, z] of S.RUINS) if (kind === 'stone') {
  for (const [a, b] of [[-0.28, 0], [0.28, 0], [-0.2, 0.1], [0.2, 0.1]]) assert(S.ground(x, z) - S.ground(x + a, z + b) < 0.25, `the stone at ${x}, ${z} hangs over an edge`);
}
// Physics arriving: every clay jar falls and comes to rest on the floor off the kolam, wood stays afloat; switched off, all go home.
{
  const cs = S.newCrates(), far = S.newSub({ x: 99, y: 0 }), run = (real, sec) => { for (let i = 0; i < sec * 60; i++) S.stepCrates(cs, far, real, i * S.STEP); };
  S.shove(cs, { x: -0.4, y: -1 }); run(1, 6);
  for (const c of cs) { const h = c.y - S.ground(c.x, S.PLANE_Z); if (c.heavy) assert(h < 0.16 && (c.x < 0 || c.x > 1.25), `a jar rests at ${c.x.toFixed(2)}, ${h.toFixed(2)} up`); else assert(h > 0.2 && Math.abs(c.y - c.hy) < 0.35); }
  run(0, 3); assert(cs.every((c) => Math.hypot(c.x - c.hx, c.y - c.hy) < 0.01));
}
// The drowned city: inside the block, under water, no taller than the sub's lane allows, clear of the hammerhead's round.
for (const [kind, x, z, , r] of [...S.RUINS, ...S.WELLS.map(([x, z]) => ['well', x, z, 0, 0.5]), ['court', ...S.KOLAM_AT, 0, 1]]) {
  const half = r * ({ jars: 0.2, stone: 0.18, well: 0.34, stall: 0.3 }[kind] ?? 0.5);
  assert(Math.abs(x) + half < S.HALF + 0.05 && Math.abs(z) + half * 0.4 < S.HALF && S.ground(x, z) < -1, `${kind} at ${x}, ${z} is out of place`);
  if (['front', 'stall', 'hall', 'corner'].includes(kind)) for (let a = 0; a < 6.3; a += 0.1) assert(Math.hypot(S.GUARD.x + S.GUARD.rx * Math.cos(a) - x, (S.GUARD.z + S.GUARD.rz * Math.sin(a) - z) * 1.6) > half * 0.7, `the hammerhead swims into the ${kind} at ${x}, ${z}`);
}
// The bottle: always reachable, never in the rock, never picked up just by following the lights.
for (const b of S.BOTTLES) {
  assert(Math.abs(b.x) <= S.REACH && b.y - S.ground(b.x, S.PLANE_Z) > 0.32, `bottle out of reach at ${b.x}, ${b.y}`);
  [S.START, ...S.PICKUPS].forEach((q, i, a) => { for (let k = 0; i && k <= 1; k += 0.02) assert(Math.hypot(S.lerp(a[i - 1].x, q.x, k) - b.x, S.lerp(a[i - 1].y, q.y, k) - b.y) > 0.5, `bottle on the route at ${b.x}, ${b.y}`); });
}
// The whale: ten minutes of it stays in its water, never teleports, never does the same move twice running.
{
  const { createWhale } = await import('./whale.ts'), w = createWhale(S.rng(7)), dt = 1 / 30; let p = w.at(0), top = -9;
  for (let t = dt; t < 600; t += dt) {
    const q = w.at(t), v = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / dt; p = q; top = Math.max(top, q.y);
    assert(q.x > 1.35 && q.x < 2.65 && q.z > -2.3 && q.z < 0.1 && q.y > -3.4 && q.y < 1.2, `whale out of its water at ${t.toFixed(1)}: ${q.x.toFixed(2)}, ${q.y.toFixed(2)}, ${q.z.toFixed(2)}`);
    assert(v < 3.2, `whale jumped at ${t.toFixed(1)}: ${v.toFixed(1)}`);
  }
  assert(top > 0.6); w.log.forEach((m, i) => assert(m !== w.log[i - 1])); console.log(`whale: ${w.log.length} moves in ten minutes, ${w.log.slice(0, 8).join(' ')}`);
}
// The broken rock never pokes up through the sea floor into the water, and meets it exactly at the edge.
for (let u = -3; u <= 3; u += 0.1) for (const [x, z] of [[u, 3], [u, -3], [3, u], [-3, u]].filter(([x, z]) => S.ground(x, z) < 0)) {
  assert.deepEqual(S.broken(x, S.ground(x, z), z), [x, S.ground(x, z), z]);
  for (let y = S.ground(x, z) - 0.05; y > S.BOTTOM; y -= 0.05) { const p = S.broken(x, y, z); assert(p.every(Number.isFinite) && S.ground(p[0], p[2]) > y, `rock pokes out at ${x}, ${y}, ${z}`); }
}
// Same seed, same sea. Scroll path ends at the cabinet.
assert.equal(S.rng(4821)(), S.rng(4821)());
assert.deepEqual(S.scrollSpot(1), S.PICKUPS[5]);
assert.deepEqual(S.scrollSpot(0), S.START);
console.log(`ok, straight run ${secs.toFixed(1)} s`);
