import type { ReactNode } from 'react';

/* ── MDX content components — server-safe, string props only ─────────────
   String props keep next-mdx-remote v6's blockJS security default intact
   (JSX *expressions* are blocked; plain string attributes are not).
   Data format: comma-separated items, pipe-separated label|sublabel.       */

const GOLD = 'rgb(var(--c-gold))';
const VIOLET = 'rgb(var(--c-violet))';
const PEARL = 'rgb(var(--c-pearl))';

function parseItems(s: string): { label: string; sub?: string }[] {
  return s.split(',').map((x) => {
    const [label, sub] = x.split('|');
    return { label: label.trim(), sub: sub?.trim() };
  });
}

function HandNote({ x, y, children, anchor = 'middle' }: {
  x: number; y: number; children: ReactNode; anchor?: 'start' | 'middle' | 'end';
}) {
  return (
    <text
      x={x} y={y} textAnchor={anchor}
      style={{ fontFamily: 'var(--font-hand)', fontSize: 15, fill: GOLD, opacity: 0.9 }}
    >
      {children}
    </text>
  );
}

/** Teacher's margin note — chalk in dusk, marker in dawn. Hidden until
 *  Teacher view unless the reader opens it here (renders always in teacher mode). */
export function InstructorNotes({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <aside className="instructor-notes" role="note">
      <p className="instructor-notes-label">
        Teacher notes{title ? `: ${title}` : ''}
      </p>
      <div className="instructor-notes-body">{children}</div>
    </aside>
  );
}

/** Rough monospace text width estimate (no DOM available at render time —
 *  these are server components), used to size boxes so long identifiers
 *  (e.g. "CollapseTimer.OnProgressChanged") don't overflow their box. */
function textBoxWidth(label: string, fontSize: number, minWidth: number, pad = 26) {
  return Math.max(minWidth, Math.round(label.length * fontSize * 0.62) + pad);
}

/** Shrink font size for longer labels so they have a fighting chance of
 *  fitting without wrapping (SVG <text> doesn't wrap on its own). */
function fitFontSize(label: string, base: number) {
  if (label.length > 30) return base - 2.5;
  if (label.length > 20) return base - 1.5;
  return base;
}

/** One source → hub → many listeners. items: "GameManager,UIManager,AudioManager" */
export function EventFanout({ source, hub, listeners, note }: {
  source: string; hub: string; listeners: string; note?: string;
}) {
  const ls = parseItems(listeners);
  const h = Math.max(ls.length * 44 + 20, 110);
  const midY = h / 2;

  const sourceFS = fitFontSize(source, 11.5);
  const hubFS = fitFontSize(hub, 11.5);
  const sourceW = textBoxWidth(source, sourceFS, 110);
  const hubW = textBoxWidth(hub, hubFS, 110);

  const sourceX = 4;
  const hubX = sourceX + sourceW + 62;
  const listenerX = hubX + hubW + 86;

  const listenerBoxes = ls.map((l) => {
    const fs = fitFontSize(l.label, 11);
    return { ...l, fs, w: textBoxWidth(l.label, fs, 140) };
  });
  const maxListenerW = Math.max(...listenerBoxes.map((b) => b.w));
  const totalW = Math.max(560, listenerX + maxListenerW + 12);

  return (
    <figure className="learn-diagram" tabIndex={0}>
      <svg style={{ minWidth: totalW * MIN_SCALE }} viewBox={`0 0 ${totalW} ${h + (note ? 26 : 0)}`} role="img" aria-label={`${source} broadcasts through ${hub} to ${ls.length} listeners`}>
        <rect x={sourceX} y={midY - 16} width={sourceW} height={32} rx={6} fill="rgba(245,166,35,0.12)" stroke={GOLD} strokeWidth={1} />
        <text x={sourceX + sourceW / 2} y={midY + 4} textAnchor="middle" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: sourceFS, fill: GOLD }}>{source}</text>
        <line x1={sourceX + sourceW + 4} y1={midY} x2={hubX - 4} y2={midY} stroke={GOLD} strokeWidth={1.2} />
        <rect x={hubX} y={midY - 16} width={hubW} height={32} rx={6} fill="rgb(var(--c-violet) / 0.15)" stroke={VIOLET} strokeWidth={1} />
        <text x={hubX + hubW / 2} y={midY + 4} textAnchor="middle" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: hubFS, fill: PEARL }}>{hub}</text>
        {listenerBoxes.map((l, i) => {
          const y = 20 + i * 44 + 16;
          return (
            <g key={l.label}>
              <path d={`M${hubX + hubW} ${midY} C ${hubX + hubW + 38} ${midY}, ${listenerX - 33} ${y}, ${listenerX} ${y}`} fill="none" stroke={VIOLET} strokeWidth={1} opacity={0.8} />
              <rect x={listenerX} y={y - 14} width={l.w} height={28} rx={6} fill="rgba(255,255,255,0.04)" stroke={`rgb(var(--c-pearl) / 0.3)`} strokeWidth={0.7} />
              <text x={listenerX + l.w / 2} y={y + 4} textAnchor="middle" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: l.fs, fill: `rgb(var(--c-pearl) / 0.85)` }}>{l.label}</text>
            </g>
          );
        })}
        {note && <HandNote x={totalW / 2} y={h + 16}>{note}</HandNote>}
      </svg>
    </figure>
  );
}

/* Text-width estimates, in px per character per px of font size. Measured in Chrome
   (mono 0.55, Space Grotesk 0.56, Caveat 0.37) and rounded UP, so a box is never
   narrower than its text. If a font changes, DiagramLint.tsx will flag it in dev. */
/* A drawing never renders below this fraction of its natural size; narrower screens
   scroll it sideways (.learn-diagram has overflow-x: auto) so 9.5px text stays ~8px. */
const MIN_SCALE = 0.85;
const monoW = (s: string, fs: number) => s.length * fs * 0.62;
const sansW = (s: string, fs: number) => s.length * fs * 0.58;
const handW = (s: string, fs: number) => s.length * fs * 0.42;

/** Small open arrowhead with its tip at (x, y), pointing r/l/u/d. */
function Head({ x, y, dir }: { x: number; y: number; dir: 'r' | 'l' | 'u' | 'd' }) {
  const [dx, dy] = dir === 'r' ? [-6, 0] : dir === 'l' ? [6, 0] : dir === 'u' ? [0, 6] : [0, -6];
  const [px, py] = dx !== 0 ? [0, 3.5] : [3.5, 0];
  return (
    <path
      d={`M${x + dx + px} ${y + dy + py} L${x} ${y} L${x + dx - px} ${y + dy - py}`}
      fill="none" stroke={GOLD} strokeWidth={1.1} opacity={0.85}
    />
  );
}

/** Enum state machine. states: "Patrol|walk waypoints,Chaser|follow player"
 *  transitions: "0-1|player in range,1-0|player lost" (indices into states).
 *  Forward transitions arc above the boxes, backward ones below. Arrows that pass
 *  over each other get separate LANES (the drawing grows taller), and the states spread
 *  apart until every label has a clear slot. Nothing here is a fixed size. */
export function StateDiagram({ states, transitions, note }: {
  states: string; transitions?: string; note?: string;
}) {
  const ss = parseItems(states);
  const LANE = 24;
  const BOX_H = 40;
  const bw = Math.max(96, ...ss.map((s) => Math.max(monoW(s.label, 12), sansW(s.sub ?? '', 9.5)) + 22));

  // 1. Lanes. A transition owns the whole stretch between its two states, so two
  //    transitions share a lane only when they do not pass over each other. Shortest
  //    hops are placed first: they take the inner lanes and long hops go over them.
  const lanes: Record<'up' | 'down', { lo: number; hi: number }[][]> = { up: [], down: [] };
  const routed = (transitions ?? '').split(',').filter(Boolean)
    .map((t) => {
      const [pair, label] = t.split('|');
      const [a, b] = pair.split('-').map(Number);
      return { a, b, label: label?.trim() ?? '' };
    })
    .filter((t) => ss[t.a] && ss[t.b] && t.a !== t.b)
    .sort((p, q) => Math.abs(p.b - p.a) - Math.abs(q.b - q.a))
    .map((t) => {
      const side: 'up' | 'down' = t.b > t.a ? 'up' : 'down';
      const lo = Math.min(t.a, t.b);
      const hi = Math.max(t.a, t.b);
      let lane = 0;
      while (lanes[side][lane]?.some((o) => lo < o.hi && hi > o.lo)) lane++;
      (lanes[side][lane] ??= []).push({ lo, hi });
      return { ...t, side, lane, half: handW(t.label, 14) / 2 + 6 };
    });

  // 2. Columns and labels. Each arrow leaves and lands on a fixed column of its box,
  //    one column per lane, then runs flat at its lane's height. A label must sit
  //    between its own two states AND clear of every column an outer arrow rises
  //    through. If any label has no such slot, spread the states and try again.
  const place = (step: number) => {
    const cx = (i: number) => step * i + step / 2;
    const col = (t: { a: number; b: number; side: string; lane: number }) => {
      const dir = t.side === 'up' ? 1 : -1;
      const off = Math.max(8 - bw / 2, 14 - 8 * t.lane);
      return { x1: cx(t.a) + dir * off, x2: cx(t.b) - dir * off };
    };
    let fits = true;
    const trans = routed.map((t) => {
      const lo = Math.min(cx(t.a), cx(t.b)) + 2 + t.half;
      const hi = Math.max(cx(t.a), cx(t.b)) - 2 - t.half;
      const mid = (cx(t.a) + cx(t.b)) / 2;
      const blocked = routed
        .filter((o) => o.side === t.side && o.lane > t.lane)
        .flatMap((o) => Object.values(col(o)))
        .sort((p, q) => p - q);
      // Free stretches for the label's CENTRE, between the blocked columns.
      const edges = [lo, ...blocked.flatMap((c) => [c - t.half - 3, c + t.half + 3]), hi];
      let best: number | null = null;
      for (let i = 0; i < edges.length; i += 2) {
        const from = Math.max(lo, edges[i]);
        const to = Math.min(hi, edges[i + 1]);
        if (from > to) continue;
        const x = Math.min(to, Math.max(from, mid));
        if (best === null || Math.abs(x - mid) < Math.abs(best - mid)) best = x;
      }
      if (best === null && t.label) fits = false;
      return { ...t, ...col(t), mid: best ?? mid };
    });
    return { fits, trans, cx };
  };
  let step = Math.max(560 / ss.length, bw + 30);
  let laid = place(step);
  // ponytail: grow-and-retry, not a solver. 40 tries of 12 covers any sane diagram;
  // past that the label is simply centred and DiagramLint flags it in dev.
  for (let i = 0; i < 40 && !laid.fits; i++) laid = place((step += 12));
  const { trans, cx } = laid;
  const w = step * ss.length;

  const top = lanes.up.length ? lanes.up.length * LANE + 18 : 10;
  const bottom = top + BOX_H;
  const below = lanes.down.length ? lanes.down.length * LANE + 14 : 10;
  const h = bottom + below + (note ? 24 : 0);

  return (
    <figure className="learn-diagram" tabIndex={0}>
      <svg style={{ minWidth: w * MIN_SCALE }} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`State machine: ${ss.map((s) => s.label).join(', ')}`}>
        {ss.map((s, i) => (
          <g key={`${s.label}-${i}`}>
            <rect x={cx(i) - bw / 2} y={top} width={bw} height={BOX_H} rx={8} fill={i === 0 ? 'rgba(245,166,35,0.12)' : 'rgb(var(--c-violet) / 0.14)'} stroke={i === 0 ? GOLD : VIOLET} strokeWidth={1} />
            <text x={cx(i)} y={top + (s.sub ? 18 : 24)} textAnchor="middle" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12, fill: PEARL }}>{s.label}</text>
            {s.sub && <text x={cx(i)} y={top + 33} textAnchor="middle" style={{ fontSize: 9.5, fill: `rgb(var(--c-pearl) / 0.8)` }}>{s.sub}</text>}
          </g>
        ))}
        {trans.map((t, i) => {
          const up = t.side === 'up';
          const vy = up ? -1 : 1;
          const sx = t.x2 > t.x1 ? 1 : -1;
          const edge = up ? top : bottom;
          const yLane = edge + vy * (12 + t.lane * LANE);
          const r = Math.min(8, Math.abs(t.x2 - t.x1) / 2);
          return (
            <g key={i}>
              <path
                d={`M${t.x1} ${edge} L${t.x1} ${yLane - vy * r} Q${t.x1} ${yLane} ${t.x1 + sx * r} ${yLane} L${t.x2 - sx * r} ${yLane} Q${t.x2} ${yLane} ${t.x2} ${yLane - vy * r} L${t.x2} ${edge}`}
                fill="none" stroke={GOLD} strokeWidth={1} opacity={0.75}
              />
              <Head x={t.x2} y={edge} dir={up ? 'd' : 'u'} />
              {t.label && (
                <text x={t.mid} y={up ? yLane - 5 : yLane + 15} textAnchor="middle" style={{ fontFamily: 'var(--font-hand)', fontSize: 14, fill: GOLD, opacity: 0.9 }}>{t.label}</text>
              )}
            </g>
          );
        })}
        {note && <HandNote x={w / 2} y={h - 8}>{note}</HandNote>}
      </svg>
    </figure>
  );
}

/** Repeating loop. steps: "Input|key presses,Logic|game rules,Physics|forces,Render|draw frame"
 *  Boxes are sized from their text. When one row would be too wide to read, the loop
 *  folds into two rows: left to right along the top, back right to left underneath. */
export function CycleDiagram({ steps, note }: { steps: string; note?: string }) {
  const ss = parseItems(steps);
  const BOX_H = 40;
  const bw = Math.max(84, ...ss.map((s) => Math.max(monoW(s.label, 12), sansW(s.sub ?? '', 9.5)) + 22));
  const fold = ss.length > 3 && ss.length * (bw + 14) + 40 > 720;
  const perRow = fold ? Math.ceil(ss.length / 2) : ss.length;
  const w = Math.max(560, 40 + perRow * (bw + 14));
  const gap = (w - 40) / perRow;
  const boxW = gap - 14;
  const rowY = [30, 30 + BOX_H + 34];
  const at = (i: number) => {
    const row = i < perRow ? 0 : 1;
    const col = row === 0 ? i : perRow - 1 - (i - perRow);
    return { row, x: 20 + gap * col + gap / 2, y: rowY[row] };
  };
  const first = at(0);
  const last = at(ss.length - 1);
  const noteY = (fold ? rowY[1] : rowY[0]) + BOX_H / 2 + (fold ? 24 : 32);
  const label = note ?? 'repeats every frame, forever';

  return (
    <figure className="learn-diagram" tabIndex={0}>
      <svg style={{ minWidth: w * MIN_SCALE }} viewBox={`0 0 ${w} ${noteY + 10}`} role="img" aria-label={`Loop: ${ss.map((s) => s.label).join(' then ')}, repeating`}>
        {ss.map((s, i) => {
          const p = at(i);
          const n = i < ss.length - 1 ? at(i + 1) : null;
          return (
            <g key={`${s.label}-${i}`}>
              <rect x={p.x - boxW / 2} y={p.y - BOX_H / 2} width={boxW} height={BOX_H} rx={7} fill="rgb(var(--c-violet) / 0.14)" stroke={VIOLET} strokeWidth={1} />
              <text x={p.x} y={p.y + (s.sub ? -2 : 4)} textAnchor="middle" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12, fill: PEARL }}>{s.label}</text>
              {s.sub && <text x={p.x} y={p.y + 13} textAnchor="middle" style={{ fontSize: 9.5, fill: `rgb(var(--c-pearl) / 0.8)` }}>{s.sub}</text>}
              {n && n.row === p.row && (() => {
                const dir = n.x > p.x ? 1 : -1;
                const x1 = p.x + dir * (boxW / 2 + 1);
                const x2 = n.x - dir * (boxW / 2 + 1);
                return (
                  <>
                    <line x1={x1} y1={p.y} x2={x2} y2={p.y} stroke={GOLD} strokeWidth={1.2} />
                    <Head x={x2} y={p.y} dir={dir === 1 ? 'r' : 'l'} />
                  </>
                );
              })()}
              {n && n.row !== p.row && (
                <>
                  <line x1={p.x} y1={p.y + BOX_H / 2} x2={n.x} y2={n.y - BOX_H / 2 - 1} stroke={GOLD} strokeWidth={1.2} />
                  <Head x={n.x} y={n.y - BOX_H / 2 - 1} dir="d" />
                </>
              )}
            </g>
          );
        })}
        {fold ? (
          <>
            <path
              d={last.x === first.x
                ? `M${last.x} ${last.y - BOX_H / 2} L${first.x} ${first.y + BOX_H / 2 + 1}`
                : `M${last.x - boxW / 2} ${last.y} L${first.x} ${last.y} L${first.x} ${first.y + BOX_H / 2 + 1}`}
              fill="none" stroke={GOLD} strokeWidth={1} strokeDasharray="5 4" opacity={0.8}
            />
            <Head x={first.x} y={first.y + BOX_H / 2 + 1} dir="u" />
          </>
        ) : (
          <path d={`M${w - 26} ${rowY[0] + 20} C ${w - 10} ${rowY[0] + 46}, 36 ${rowY[0] + 46}, 26 ${rowY[0] + 22}`} fill="none" stroke={GOLD} strokeWidth={1} strokeDasharray="5 4" opacity={0.7} />
        )}
        <HandNote x={w / 2} y={noteY}>{label}</HandNote>
      </svg>
    </figure>
  );
}

/** One parent, many children. root: "BaseScreen|abstract" leaves: "SplashScreen|first,..."
 *  Box widths and the drawing's width come from the text. */
export function TreeDiagram({ root, leaves, note }: { root: string; leaves: string; note?: string }) {
  const r = parseItems(root)[0];
  const ls = parseItems(leaves);
  const rootW = Math.max(140, Math.max(monoW(r.label, 12), sansW(r.sub ?? '', 9.5)) + 24);
  const leafW = Math.max(72, ...ls.map((l) => Math.max(monoW(l.label, 10.5), sansW(l.sub ?? '', 9.5)) + 18));
  const w = Math.max(560, rootW + 16, ls.length * (leafW + 16));
  const gap = w / ls.length;
  const leafH = ls.some((l) => l.sub) ? 42 : 32;
  const h = 88 + leafH + (note ? 32 : 10);
  return (
    <figure className="learn-diagram" tabIndex={0}>
      <svg style={{ minWidth: w * MIN_SCALE }} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${r.label} is the base of ${ls.map((l) => l.label).join(', ')}`}>
        <rect x={w / 2 - rootW / 2} y={8} width={rootW} height={36} rx={7} fill="rgba(245,166,35,0.12)" stroke={GOLD} strokeWidth={1} />
        <text x={w / 2} y={r.sub ? 24 : 30} textAnchor="middle" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12, fill: GOLD }}>{r.label}</text>
        {r.sub && <text x={w / 2} y={38} textAnchor="middle" style={{ fontSize: 9.5, fill: `rgb(var(--c-pearl) / 0.8)` }}>{r.sub}</text>}
        {ls.map((l, i) => {
          const cx = gap * i + gap / 2;
          return (
            <g key={`${l.label}-${i}`}>
              <path d={`M${w / 2} 44 C ${w / 2} 66, ${cx} 70, ${cx} 88`} fill="none" stroke={VIOLET} strokeWidth={1} opacity={0.8} />
              <rect x={cx - gap / 2 + 8} y={88} width={gap - 16} height={leafH} rx={6} fill="rgb(var(--c-violet) / 0.14)" stroke={VIOLET} strokeWidth={1} />
              <text x={cx} y={l.sub ? 105 : 88 + leafH / 2 + 4} textAnchor="middle" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 10.5, fill: PEARL }}>{l.label}</text>
              {l.sub && <text x={cx} y={120} textAnchor="middle" style={{ fontSize: 9.5, fill: `rgb(var(--c-pearl) / 0.8)` }}>{l.sub}</text>}
            </g>
          );
        })}
        {note && <HandNote x={w / 2} y={h - 8}>{note}</HandNote>}
      </svg>
    </figure>
  );
}

const CALLOUTS = {
  note:    { label: 'Note',    cls: 'border-violet bg-violet/15' },
  tip:     { label: 'Tip',     cls: 'border-gold bg-gold/15' },
  warning: { label: 'Warning', cls: 'border-[#ff6fa3] bg-[#ff6fa3]/15' },
} as const;

/** Boxed aside. `<Callout type="warning" title="Close the editor first">…</Callout>` */
export function Callout({ type = 'note', title, children }: {
  type?: string; title?: string; children: ReactNode;
}) {
  const c = CALLOUTS[type as keyof typeof CALLOUTS] ?? CALLOUTS.note;
  return (
    <aside role="note" className={`not-prose my-6 rounded-2xl border-l-8 px-5 py-4 text-base leading-relaxed text-pearl/95 ${c.cls}`}>
      <p className="mb-1 font-bold">{title ?? c.label}</p>
      <div className="[&>p]:my-1.5 [&_a]:text-gold [&_a]:underline [&_code]:text-gold">{children}</div>
    </aside>
  );
}

/** Captioned screenshot. `mark` outlines what to look at: "x,y,w,h" in percent of the
 *  image, several boxes separated by `;`.
 *  `<Figure src="/learn/cry-tiger/u1-play.png" alt="…" caption="…" mark="62,4,18,9" />`
 *  why <img> and not next/image: screenshots have no fixed size and string-only MDX
 *  props cannot pass width/height numbers. */
export function Figure({ src, alt, caption, mark }: {
  src: string; alt: string; caption?: string; mark?: string;
}) {
  const boxes = (mark ?? '')
    .split(';')
    .map((b) => b.split(',').map((n) => Number(n.trim())))
    .filter((b) => b.length === 4 && b.every((n) => Number.isFinite(n)));
  return (
    <figure className="not-prose my-8">
      <div className="relative overflow-hidden rounded-3xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" className="block h-auto w-full" />
        {boxes.map(([x, y, w, h], i) => (
          <span
            key={i}
            aria-hidden
            className="pointer-events-none absolute rounded-sm border-2 border-gold shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
            style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
          />
        ))}
      </div>
      {caption && <figcaption className="mt-2 text-pearl/85">{caption}</figcaption>}
    </figure>
  );
}

export const learnMdxComponents = {
  // Wide code scrolls sideways, so the keyboard must reach it. Highlighted code is already reachable; plain blocks are not.
  pre: (p: React.HTMLAttributes<HTMLPreElement> & { 'data-language'?: string }) => <pre {...p} tabIndex={p['data-language'] ? undefined : 0} />,
  // The checklists are drawings, not controls: a screen reader reads the text and skips the box.
  input: (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} aria-hidden="true" />,
  Callout,
  Figure,
  InstructorNotes,
  EventFanout,
  StateDiagram,
  CycleDiagram,
  TreeDiagram,
};
