/**
 * What the whale decides to do on the poster. It cruises in the deep for a random while, then picks
 * a move it did not just do, facing either way. Every move only adds marks to one running path, so
 * there is no loop point and nothing to jump between. No rendering here: sim.check.mjs can run it.
 */
interface Mark { t: number; x: number; y: number; z: number; nose: number; loop: number; spout: number }
/** [seconds since the last mark, along the swim, height, nose up 0..1, back turned into the loop 0..1, blowing] */
type Step = [number, number, number, number?, number?, number?];
export const MOVES: Record<string, Step[]> = {
  breach: [[1.8, 0.1, -3.05, 0, 1], [2.2, 0.75, -2.6, 0, 1], [1.1, 0.92, -1.5, 0, 1], [0.7, 0.75, -0.25, 0, 1], [0.6, 0.35, 0.8, 0, 1], [0.65, -0.15, 0.7, 0, 1], [0.65, -0.65, -0.35, 0, 1], [1, -1, -1.4, 0, 1], [1.5, -0.9, -2.1]],
  // Comes up to breathe, rolls forward and lifts its tail as it goes down.
  blow: [[2.4, -0.8, -1.5], [1.7, -0.45, -0.24], [0.9, -0.12, -0.1, 0, 0, 1], [1.3, 0.3, -0.12], [1.1, 0.66, -0.5], [1.2, 0.85, -1.5], [1.6, 0.7, -2.4]],
  // Stands upright with its head out, has a look round, sinks back.
  look: [[2.4, -0.5, -2.2, 0.2], [2, -0.1, -1.1, 1], [1.4, 0, -0.42, 1], [1.7, 0.02, -0.38, 1], [1.8, 0.04, -1.3, 0.9], [2, 0.35, -2.3, 0]],
};
const MID = { x: 2.08, z: -1.1 };

export function createWhale(rand = Math.random) {
  const marks: Mark[] = [], log: string[] = [];
  let last = '', turn = rand() * 6.28, way = 1, lean = 0.35;
  const add = (dt: number, x: number, y: number, z: number, nose = 0, loop = 0, spout = 0) => marks.push({ t: (marks.at(-1)?.t ?? 0) + dt, x, y, z, nose, loop, spout });
  const cruise = (n: number) => { for (let i = 0; i < n; i++) { turn += way * (0.75 + rand() * 0.35); add(1.5 + rand() * 1.3, MID.x - 0.12 + 0.42 * Math.cos(turn), -2.75 + rand() * 0.5, MID.z + 0.85 * Math.sin(turn)); } };
  function plan(name?: string) {
    const names = Object.keys(MOVES).filter((m) => m !== last); last = name ?? names[Math.floor(rand() * names.length)]; log.push(last);
    const dir = rand() < 0.5 ? -1 : 1, x = MID.x + (rand() - 0.5) * 0.24, high = 0.85 + rand() * 0.2; lean = rand() < 0.5 ? -0.35 : 0.35;
    for (const [dt, a, y, nose, loop, spout] of MOVES[last]) add(dt * (0.94 + rand() * 0.14), x, y > 0 ? y * high : y, MID.z + dir * a, nose, loop, spout);
    const e = marks.at(-1)!; turn = Math.atan2(e.z - MID.z, e.x - MID.x + 0.12); way = rand() < 0.5 ? -1 : 1;
    cruise(2 + Math.floor(rand() * 5));
  }
  add(0, MID.x, -2.6, MID.z - 0.65); add(1, MID.x, -2.8, MID.z - 0.3); plan('breach');   // a first visitor should see the leap early
  /** Smooth curve through the marks (Catmull-Rom over uneven times). */
  function at(time: number) {
    while (marks.length < 4 || marks.at(-3)!.t < time + 1) plan();
    while (marks.length > 4 && marks[2].t < time - 1) marks.shift();
    let i = marks.length - 2; while (i > 0 && marks[i].t > time) i--;
    const b = marks[i], c = marks[i + 1], a = marks[i - 1] ?? b, d = marks[i + 2] ?? c, h = c.t - b.t, k = Math.min(1, Math.max(0, (time - b.t) / h)), k2 = k * k, k3 = k2 * k, ease = 3 * k2 - 2 * k3;
    const f = (q: 'x' | 'y' | 'z') => (2 * k3 - 3 * k2 + 1) * b[q] + (k3 - 2 * k2 + k) * ((c[q] - a[q]) / (c.t - a.t)) * h + ease * c[q] + (k3 - k2) * ((d[q] - b[q]) / (d.t - b.t)) * h;
    const mix = (q: 'nose' | 'loop') => b[q] + (c[q] - b[q]) * ease;
    return { x: f('x'), y: f('y'), z: f('z'), nose: mix('nose'), loop: mix('loop'), spout: b.spout > 0 && k < 0.7, lean };
  }
  return { at, log, /** For tests: do this next. */ next: (name: string) => plan(name) };
}
