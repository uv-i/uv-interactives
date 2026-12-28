import { HALF, LINE_Y, SPAWN_Y, TOP, radius, type Event, type Game } from './sim';

/** World units shown: the board plus its frame. The canvas keeps this shape. */
export const VIEW = { w: 7.7, h: 9.6, floor: 0.62 };
// Where the body sits in each picture (Wildlife.asset), so what you see touching is what touches.
const FRAC = [0.6748, 0.5683, 0.6158, 0.6533, 0.615, 0.5801, 0.6463, 0.6665, 0.6443, 0.6451, 0.6914, 0.6447];
const CX = [0.04, -0.0303, 0.0415, -0.0385, 0.0312, -0.0294, 0.0376, 0.0331, -0.0312, 0.0365, -0.0386, 0.0301];
const CY = [-0.0024, -0.1021, -0.0466, -0.0187, -0.0456, -0.0854, -0.0324, -0.0173, -0.0317, -0.0314, -0.0187, -0.0016];
const TINT = ['#ccbdeb', '#ff8cb8', '#ff8529', '#c7cce6', '#6670e0', '#ffad6b', '#f05785', '#c7804d', '#855473', '#d1c9c2', '#b875eb', '#6bb8fa'];
const WORDS = ['Wild!', 'Roarsome!', 'Beastly!', 'Ferocious!', 'LEGENDARY!'], WORD_INK = ['#d63f62', '#d9690d', '#7b46c6', '#0f7d75', '#9a6400'];

interface Puff { x: number; y: number; vx: number; vy: number; t: number; r: number; c: string }
interface Pop { x: number; y: number; t: number; text: string; size: number; combo: boolean }

export function createDrawing(canvas: HTMLCanvasElement, calm: boolean, onReady: () => void) {
  const c = canvas.getContext('2d')!, font = getComputedStyle(canvas).fontFamily;
  const load = (n: string) => { const i = new Image(); i.src = `/arcade/${n}.webp`; return i; };
  const face = Array.from({ length: TOP + 1 }, (_, l) => load(`${l}`)), alt = face.map((_, l) => load(`${l}b`));
  const back = load('backdrop'), bar = load('bar'), knob = load('knob');
  void Promise.allSettled([...face, back, bar, knob].map((i) => i.decode())).then(onReady);
  const ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;
  const smile = new Map<number, number>();   // animal id -> how long its other face stays on
  let puffs: Puff[] = [], pops: Pop[] = [], word: { text: string; tier: number; t: number } | null = null, shake = 0, lane = 0, clock = 0, W = 0, H = 0, s = 1;

  const burst = (x: number, y: number, color: string, n: number, r: number) => {
    if (!calm) for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 2.5 + Math.random() * 2.5; puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, r, c: color }); }
  };
  return {
    resize() {
      const dpr = Math.min(2, devicePixelRatio || 1); W = Math.round(canvas.clientWidth * dpr); H = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } s = W / VIEW.w;
    },
    /** Screen position to board position. */
    toX(clientX: number) { const b = canvas.getBoundingClientRect(); return ((clientX - b.left) / b.width - 0.5) * VIEW.w; },
    clear() { puffs = []; pops = []; word = null; shake = 0; smile.clear(); },
    react(e: Event) {
      if (e.k !== 'merge') return;
      const l = Math.min(e.l, TOP); burst(e.x, e.y, TINT[l], 8 + l, 0.13 + l * 0.025);
      const n = lane++ % 5; pops.push({ x: e.x + (n % 2 ? 0.3 : -0.3), y: e.y + 0.3 + 0.35 * n, t: 0, text: `+${e.score}`, size: 0.5 + l * 0.035, combo: e.combo > 1 });
      if (e.combo > 1) { word = { text: WORDS[Math.min(e.combo - 2, 4)], tier: Math.min(e.combo - 2, 4), t: 0 }; burst(0, 4.6, '#ffcc4d', 6 + word.tier * 2, 0.16); }
      if (e.l >= 8 && !calm) shake = 0.06 + (e.l - 8) * 0.03;
    },
    frame(g: Game, dt: number) {
      clock += dt; c.setTransform(1, 0, 0, 1, 0, 0);
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#a8d9bf'); sky.addColorStop(1, '#e6ebbd'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      if (ok(back)) { const k = Math.max(W / back.naturalWidth, H / back.naturalHeight), w = back.naturalWidth * k, h = back.naturalHeight * k; c.globalAlpha = 0.9; c.drawImage(back, (W - w) / 2, H - h, w, h); c.globalAlpha = 1; }
      shake *= Math.exp(-dt * 12); const jx = (Math.random() - 0.5) * shake * 2, jy = (Math.random() - 0.5) * shake * 2;
      // From here on: board units, y up, floor at 0.
      c.setTransform(s, 0, 0, -s, W / 2 + jx * s, H - VIEW.floor * s + jy * s);
      const post = (x: number, y: number, len: number, flat: boolean) => { c.save(); c.translate(x, y); if (flat) c.rotate(Math.PI / 2); if (ok(bar)) c.drawImage(bar, -0.236, -len / 2, 0.472, len); else { c.fillStyle = '#b98a55'; c.fillRect(-0.2, -len / 2, 0.4, len); } c.restore(); };
      post(0, -0.175, HALF * 2 + 0.7, true);
      const dash = (x0: number, y0: number, x1: number, y1: number, color: string, w: number) => { c.strokeStyle = color; c.lineWidth = w; c.setLineDash([0.32, 0.26]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]); };
      if (g.held !== null) dash(g.heldX, SPAWN_Y - radius(g.held), g.heldX, 0, '#2a1f4838', 0.05);

      const animal = (l: number, x: number, y: number, a: number, sx: number, sy: number, id: number) => {
        const r = radius(l), size = (r * 2) / FRAC[l], pic = (smile.get(id) ?? 0) > 0 && ok(alt[l]) ? alt[l] : face[l];
        c.save(); c.translate(x, y - r); c.scale(sx, sy); c.translate(0, r); c.rotate(a);   // squash from the feet, not the middle
        if (ok(pic)) { c.scale(1, -1); c.drawImage(pic, -size * (0.5 + CX[l]), -size * (0.5 - CY[l]), size, size); }
        else { c.fillStyle = TINT[l]; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
        c.restore();
      };
      for (const p of [...g.pieces].sort((a, b) => b.l - a.l)) {   // small ones in front: they sit in the gaps
        const left = (smile.get(p.id) ?? -Math.random() * 6) - (smile.has(p.id) ? dt : 0);
        smile.set(p.id, p.pop < 0.02 ? 0.6 : left < -9 ? 0.4 + Math.random() * 0.5 : left);
        const k = Math.min(1, p.pop / 0.2), pop = k < 0.6 ? 0.35 + 0.77 * (k / 0.6) : 1.12 - 0.12 * ((k - 0.6) / 0.4);
        const q = Math.sin(p.squash * Math.PI) * (0.12 - p.l * 0.006), n = p.near && !calm ? 1 + 0.05 * Math.sin(clock * 9 + p.id) : 1;
        animal(p.l, p.x, p.y, p.a, pop * n * (1 + q), pop * n * (1 - q), p.id);
      }
      if (g.held !== null) animal(g.held, g.heldX, SPAWN_Y, 0, 1, 1, 0);

      const hot = g.over > 0; dash(-HALF, LINE_Y, HALF, LINE_Y, hot && Math.sin(clock * 16) > 0 ? '#d3123f' : '#d6405fb0', hot ? 0.12 : 0.07);
      for (const x of [-1, 1]) { post(x * (HALF + 0.175), 4.25, 8.85, false); if (ok(knob)) for (const y of [8.5, -0.175]) c.drawImage(knob, x * (HALF + 0.175) - 0.34, y - 0.34, 0.68, 0.68); }

      puffs = puffs.filter((p) => (p.t += dt) < 0.4);
      for (const p of puffs) { const f = Math.exp(-4 * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - p.t / 0.4), 0, 7); c.fill(); }
      const say = (t: string, x: number, y: number, size: number, ink: string, a: number) => {
        c.save(); c.translate(x, y); c.scale(1, -1); c.globalAlpha = a; c.font = `800 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        const fit = Math.min(1, 5.8 / c.measureText(t).width); c.scale(fit, fit); c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = '#fff'; c.strokeText(t, 0, 0); c.fillStyle = ink; c.fillText(t, 0, 0); c.restore();
      };
      pops = pops.filter((p) => (p.t += dt) < 1.1);
      for (const p of pops) { p.y += (2 - 1.5 * (p.t / 1.1)) * dt; say(p.text, Math.max(-2.7, Math.min(2.7, p.x)), Math.min(8.4, p.y), p.size, p.combo ? '#9a6400' : '#43306f', Math.min(1, (1.1 - p.t) / 0.4)); }
      if (word && (word.t += dt) < 1.4) { const k = word.t, z = k < 0.12 ? 0.2 + 8.5 * k : k < 0.25 ? 1.22 - 1.7 * (k - 0.12) : 1; say(word.text, 0, 4.5 + 0.5 * k, (1 + word.tier * 0.16) * (calm ? 1 : z), WORD_INK[word.tier], Math.min(1, (1.4 - k) / 0.5)); }
    },
  };
}
