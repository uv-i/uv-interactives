/**
 * MergeVerse, the arcade cut: 60 seconds, one board, how big an animal can you make?
 * Sizes, bounce, weight, scoring and combo rules are the Unity game's own numbers
 * (Wildlife.asset, BoardController.cs). Two things differ, both because of the clock:
 *  - the drops grow with your biggest animal (`shift`). With the Unity odds 60 seconds holds about
 *    180 mice worth of animals, a Bear at best, and nobody would ever meet the Elephant;
 *  - no shop, gems or boosters.
 * why no physics library: everything is a circle in a box, which is this file.
 * Units are Unity's: the board is 6.4 wide, y goes up from the floor.
 */
export const NAMES = ['Mouse', 'Rabbit', 'Fox', 'Raccoon', 'Wolf', 'Deer', 'Boar', 'Bear', 'Bison', 'Rhino', 'Hippo', 'Elephant'];
export const TOP = NAMES.length - 1;
export const HALF = 3.2, SPAWN_Y = 7.6, LINE_Y = 6.4, ROUND = 60, STEP = 1 / 120;
const GRAVITY = 9.81 * 3, COOLDOWN = 0.45, GRACE = 1.5, OVER_AFTER = 1.2, SETTLE = 1.6, ITER = 10, SLOP = 0.01;
const ODDS = [42, 28, 18, 9, 3], LATE = [24, 26, 22, 18, 10], RAMP = 60;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const radius = (l: number) => 0.27 * 1.2 ** l;
const bounce = (l: number) => mix(0.45, 0.12, l / TOP), grip = (l: number) => mix(0.15, 0.45, l / TOP);

export interface Piece { id: number; l: number; x: number; y: number; vx: number; vy: number; a: number; w: number; r: number; im: number; ii: number; born: number; pop: number; squash: number; near: boolean }
export type Event =
  | { k: 'drop' } | { k: 'end' } | { k: 'tick' }
  | { k: 'merge'; x: number; y: number; l: number; score: number; combo: number };
export interface Game { t: number; left: number; running: boolean; ending: number; done: boolean; full: boolean; pieces: Piece[]; held: number | null; heldX: number; next: number; ready: number; score: number; best: number; combo: number; lastMerge: number; over: number; drops: number; events: Event[]; id: number; memo: Map<number, [number, number]>; rnd: () => number }

export function newGame(rnd: () => number = Math.random): Game {
  const g: Game = { t: 0, left: ROUND, running: false, ending: -1, done: false, full: false, pieces: [], held: null, heldX: 0, next: 0, ready: 0, score: 0, best: 0, combo: 0, lastMerge: -9, over: 0, drops: 0, events: [], id: 1, memo: new Map(), rnd };
  g.held = roll(g); g.next = roll(g); return g;
}
/** What falls next: the Unity odds, moved up the ladder once the board has outgrown mice. */
function roll(g: Game) {
  const k = Math.min(1, g.drops / RAMP), shift = Math.max(0, g.best - 5), here = new Set(g.pieces.map((p) => p.l));
  // An animal with no partner on its way would be stuck for good, so its size stays a little likelier.
  const w = ODDS.map((o, i) => mix(o, LATE[i], k) * (here.has(i + shift) ? 1.6 : 1));
  let at = g.rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { at -= w[i]; if (at <= 0) return i + shift; }
  return shift;
}
function add(g: Game, l: number, x: number, y: number) {
  const r = radius(l), m = Math.PI * r * r * mix(0.75, 1.2, l / TOP);
  const p: Piece = { id: g.id++, l, x, y, vx: 0, vy: 0, a: 0, w: 0, r, im: 1 / m, ii: 2 / (m * r * r), born: g.t, pop: 9, squash: 0, near: false };
  g.pieces.push(p); g.best = Math.max(g.best, l); return p;
}
export const clampX = (l: number, x: number) => Math.max(-HALF + radius(l) + 0.02, Math.min(HALF - radius(l) - 0.02, x));
export function aim(g: Game, x: number) { if (g.held !== null) g.heldX = clampX(g.held, x); else g.heldX = Math.max(-HALF, Math.min(HALF, x)); }
/** Lets the held animal go. The clock starts with the first one. */
export function drop(g: Game) {
  if (g.held === null || g.done || g.ending >= 0) return false;
  add(g, g.held, clampX(g.held, g.heldX), SPAWN_Y); g.running = true; g.held = null; g.drops++; g.ready = g.t + COOLDOWN; g.events.push({ k: 'drop' });
  return true;
}
function merge(g: Game, a: Piece, b: Piece) {
  const l = a.l + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  g.combo = g.t - g.lastMerge < 1.4 ? g.combo + 1 : 1; g.lastMerge = g.t;
  let score = Math.round(((l * (l + 1)) / 2) * (1 + 0.5 * (g.combo - 1)));
  g.pieces = g.pieces.filter((p) => p !== a && p !== b);
  // The stack jumps a little around every merge: small ones hop, big ones shrug.
  const reach = 1.2 + radius(Math.min(l, TOP)), power = 1.5 + l * 0.35;
  for (const p of g.pieces) {
    const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d > reach || d < 0.01) continue;
    const dv = Math.min((power * (1 - d / reach)) / Math.sqrt(Math.max(0.05, 1 / p.im)), 6), ux = dx / d, uy = dy / d + 0.35, u = Math.hypot(ux, uy) || 1;
    p.vx += (ux / u) * dv; p.vy += (uy / u) * dv;
  }
  if (l <= TOP) { const p = add(g, l, Math.max(-HALF + radius(l), Math.min(HALF - radius(l), x)), Math.max(radius(l), y)); p.vy = 2.5; p.pop = 0; }
  else score += 500;
  g.score += score; g.events.push({ k: 'merge', x, y, l, score, combo: g.combo });
}

interface Hit { a: Piece; b: Piece | null; nx: number; ny: number; pen: number; mn: number; mt: number; mu: number; goal: number; key: number; jn: number; jt: number }
/** One fixed step. Normal and friction impulses, warm-started so a tall stack holds still. */
export function step(g: Game) {
  if (g.done) return;
  const dt = STEP; g.t += dt;
  if (g.running && g.ending < 0) {
    const before = Math.ceil(g.left); g.left = Math.max(0, g.left - dt);
    if (Math.ceil(g.left) < before && g.left <= 5 && g.left > 0) g.events.push({ k: 'tick' });
    if (g.left === 0) { g.ending = 0; g.held = null; g.events.push({ k: 'end' }); }
  }
  // Time is up: the last drops still land and merge before the score is final.
  if (g.ending >= 0 && (g.ending += dt) > SETTLE) { g.done = true; return; }
  if (g.held === null && g.ending < 0 && g.t >= g.ready) { g.held = g.next; g.next = roll(g); g.heldX = clampX(g.held, g.heldX); }

  const P = g.pieces, hits: Hit[] = [];
  for (const p of P) { p.vy -= GRAVITY * dt; p.near = false; p.pop += dt; p.squash = Math.max(0, p.squash - dt / 0.14); }
  const hit = (a: Piece, b: Piece | null, nx: number, ny: number, pen: number, wall: number) => {
    const rvn = (b ? b.vx : 0) * nx + (b ? b.vy : 0) * ny - a.vx * nx - a.vy * ny, e = b ? Math.max(bounce(a.l), bounce(b.l)) : bounce(a.l), im = a.im + (b ? b.im : 0);
    if (rvn < -4) { a.squash = 1; if (b) b.squash = 1; }
    const key = b ? a.id * 8192 + b.id : -(a.id * 4 + wall), old = g.memo.get(key);
    const h: Hit = { a, b, nx, ny, pen, mn: 1 / im, mt: 1 / (im + a.ii * a.r * a.r + (b ? b.ii * b.r * b.r : 0)), mu: Math.sqrt(grip(a.l) * (b ? grip(b.l) : 0.4)), goal: rvn < -1 ? -e * rvn : 0, key, jn: old ? old[0] : 0, jt: old ? old[1] : 0 };
    hits.push(h);
  };
  const push = (h: Hit, jn: number, jt: number) => {
    const { a, b, nx, ny } = h, ix = nx * jn - ny * jt, iy = ny * jn + nx * jt;
    a.vx -= ix * a.im; a.vy -= iy * a.im; a.w -= jt * a.r * a.ii;
    if (b) { b.vx += ix * b.im; b.vy += iy * b.im; b.w -= jt * b.r * b.ii; }
  };
  const pairs: [Piece, Piece][] = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i];
    if (a.y < a.r + SLOP) hit(a, null, 0, -1, a.r - a.y, 0);
    if (a.x < a.r - HALF + SLOP) hit(a, null, -1, 0, a.r - HALF - a.x, 1);
    if (a.x > HALF - a.r - SLOP) hit(a, null, 1, 0, a.x - HALF + a.r, 2);
    for (let j = i + 1; j < P.length; j++) {
      const b = P[j], dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r, d2 = dx * dx + dy * dy, twin = a.l === b.l;
      if (d2 > (rr + 0.45) ** 2) continue;
      const d = Math.sqrt(d2) || 1e-6;
      if (d < rr + SLOP) { if (twin) pairs.push([a, b]); else hit(a, b, dx / d, dy / d, rr - d, 0); }
      else if (twin) a.near = b.near = true;
    }
  }
  // After every hit is measured: pushing earlier made a resting animal look like it had just landed, and it bounced.
  for (const h of hits) push(h, h.jn, h.jt);
  for (let k = 0; k < ITER; k++) for (const h of hits) {
    const { a, b, nx, ny } = h, dvx = (b ? b.vx : 0) - a.vx, dvy = (b ? b.vy : 0) - a.vy;
    const jn = Math.max(0, h.jn - h.mn * (dvx * nx + dvy * ny - h.goal)), d1 = jn - h.jn; h.jn = jn; push(h, d1, 0);
    const vx = (b ? b.vx : 0) - a.vx, vy = (b ? b.vy : 0) - a.vy, vt = -vx * ny + vy * nx - a.w * a.r - (b ? b.w * b.r : 0);
    const jt = Math.max(-h.mu * jn, Math.min(h.mu * jn, h.jt - h.mt * vt)), d2 = jt - h.jt; h.jt = jt; push(h, 0, d2);
  }
  g.memo.clear(); for (const h of hits) g.memo.set(h.key, [h.jn, h.jt]);
  for (const p of P) { p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; p.w *= 0.998; }
  for (const h of hits) {   // ease overlaps apart; never all at once, or the stack twitches
    const c = Math.min(0.05, Math.max(0, h.pen - 0.008) * 0.2) * h.mn;
    h.a.x -= h.nx * c * h.a.im; h.a.y -= h.ny * c * h.a.im; if (h.b) { h.b.x += h.nx * c * h.b.im; h.b.y += h.ny * c * h.b.im; }
  }
  // The box always wins: a big animal appearing in a tight pile must not squeeze a mouse through the floor.
  for (const p of P) { p.x = Math.max(p.r - HALF, Math.min(HALF - p.r, p.x)); p.y = Math.max(p.r, p.y); }
  for (const [a, b] of pairs) if (g.pieces.includes(a) && g.pieces.includes(b)) merge(g, a, b);

  const high = g.pieces.some((p) => g.t - p.born > GRACE && p.y > LINE_Y);
  g.over = high && g.ending < 0 ? g.over + dt : 0;
  if (g.over > OVER_AFTER) { g.full = true; g.done = true; g.held = null; g.events.push({ k: 'end' }); }
}
