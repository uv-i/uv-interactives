'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Volume2, VolumeX } from 'lucide-react';
import { NAMES, ROUND, STEP, aim, drop, newGame, step, type Game } from './sim';
import { createDrawing } from './draw';
import { createSound } from './sound';
import { readMuted, saveMuted } from '@/shared/ui/ClickSound';
import { WAYS } from '@/shared/ways';
import css from './arcade.module.css';

const KEY = 'uvi-arcade-best';
const readBest = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const Animal = ({ l, className }: { l: number; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- already the right size and format
  <img className={className} src={`/arcade/${l}.webp`} alt={NAMES[l]} draggable={false} />
);

type Phase = 'intro' | 'play' | 'over';
interface Hud { left: number; score: number; next: number; best: number }
interface Result { score: number; animal: number; full: boolean; record: boolean; top: number }

export function Arcade() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), start = useRef<() => void>(() => {});
  const sound = useRef<ReturnType<typeof createSound> | null>(null), again = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>('intro'), [hud, setHud] = useState<Hud>({ left: ROUND, score: 0, next: 0, best: 0 });
  const [result, setResult] = useState<Result | null>(null), [muted, setMuted] = useState(false), [ready, setReady] = useState(false);
  const endedAt = useRef(0);   // taps meant for the last drop must not press what has just appeared under the finger
  const [home, setHome] = useState('/');   // whoever came from the ending goes back to the ending
  useEffect(() => { if (new URLSearchParams(location.search).get('from') === 'dive') setHome('/?end'); }, []);

  useEffect(() => {
    const el = root.current!, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const art = createDrawing(canvas.current!, calm, () => setReady(true)), fx = (sound.current = createSound());
    if (readMuted()) { fx.mute(true); setMuted(true); }
    // Before the first game the board plays itself, like any arcade machine nobody is standing at.
    let g: Game = newGame(), mode: Phase = 'intro', raf = 0, last = performance.now(), bank = 0, shown = '', think = 0;
    const keys = new Set<string>();

    start.current = () => { fx.unlock(); g = newGame(); art.clear(); mode = 'play'; bank = 0; shown = ''; setPhase('play'); setResult(null); };
    const letGo = () => { if (mode === 'play' && drop(g)) fx.drop(); };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (mode === 'play') { const k = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0); if (k) aim(g, g.heldX + k * dt * 5.5); }
      else if (mode === 'intro' && !calm) { if (g.done || g.left < 20) { g = newGame(); art.clear(); } if ((think += dt) > 0.9 && g.held !== null) { think = 0; aim(g, Math.random() * 6 - 3); drop(g); } }
      if (mode !== 'over') for (bank += dt; bank >= STEP; bank -= STEP) step(g);
      for (const e of g.events) {
        art.react(e); if (mode !== 'play') continue;
        if (e.k === 'merge') fx.merge(e.l, e.combo); else if (e.k === 'tick') fx.tick(); else if (e.k === 'end') fx.end();
      }
      g.events.length = 0; art.frame(g, dt);
      if (mode !== 'play') return;
      const h: Hud = { left: Math.ceil(g.left), score: g.score, next: g.next, best: g.best }, id = JSON.stringify(h);
      if (id !== shown) { shown = id; setHud(h); }
      if (g.done) {
        mode = 'over'; const top = readBest(), record = g.score > top; if (record) try { localStorage.setItem(KEY, String(g.score)); } catch { /* private window: the best score just isn't kept */ }
        setResult({ score: g.score, animal: g.best, full: g.full, record, top: Math.max(top, g.score) }); endedAt.current = performance.now(); setPhase('over');
      }
    };
    const ro = new ResizeObserver(() => art.resize()); ro.observe(canvas.current!); art.resize(); raf = requestAnimationFrame(frame);

    // Move to aim, let go to drop: the same for a mouse and a thumb. Buttons keep their own taps.
    let pressed = false; const onButton = (e: Event) => !!(e.target as Element).closest?.('a, button');
    const at = (e: PointerEvent) => { if (mode === 'play') aim(g, art.toX(e.clientX)); };
    const down = (e: PointerEvent) => { if (!onButton(e)) { pressed = true; at(e); } };
    const up = (e: PointerEvent) => { if (pressed && !onButton(e)) { at(e); letGo(); } pressed = false; };
    const cancel = () => { pressed = false; };
    const key = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys.add(k);
      if (mode === 'play' && !onButton(e) && (k === ' ' || k === 'ArrowDown' || k === 'Enter')) { e.preventDefault(); if (!e.repeat) letGo(); }
    };
    const keyUp = (e: KeyboardEvent) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key), blur = () => keys.clear();
    el.addEventListener('pointermove', at); el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel);
    addEventListener('keydown', key); addEventListener('keyup', keyUp); addEventListener('blur', blur);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); fx.close();
      el.removeEventListener('pointermove', at); el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel);
      removeEventListener('keydown', key); removeEventListener('keyup', keyUp); removeEventListener('blur', blur);
    };
  }, []);
  // Held back a moment, so a tap meant for the last drop cannot start a new game by accident.
  useEffect(() => { if (phase !== 'over') return; const t = setTimeout(() => again.current?.focus({ preventScroll: true }), 700); return () => clearTimeout(t); }, [phase]);

  const toggle = () => { sound.current?.unlock(); sound.current?.mute(!muted); setMuted(!muted); saveMuted(!muted); };
  return (
    <div ref={root} className={css.root} data-phase={phase} data-quiet={muted || undefined}>
      <div className={css.bar}>
        <Link className={css.pill} href={home}>Back to the dive</Link>
        <button type="button" className={css.pill} onClick={toggle} aria-pressed={muted} aria-label="Mute sound">{muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>
      </div>
      <div className={css.game}>
        <dl className={css.hud} aria-hidden={phase !== 'play'}>
          <div><dt>Score</dt><dd>{hud.score.toLocaleString('en')}</dd></div>
          <div className={css.time} data-hot={hud.left <= 10 || undefined}><dt>Time</dt><dd>{hud.left}</dd></div>
          <div><dt>Next</dt><dd><Animal l={hud.next} /></dd></div>
          <div className={css.biggest}><dt>Biggest</dt><dd><Animal l={hud.best} /></dd></div>
        </dl>
        <div className={css.screen}>
          <canvas ref={canvas} className={css.canvas} data-on={ready || undefined} role="img" aria-label="The board: animals fall in from the top, and two of the same kind merge into a bigger one" />
          {phase === 'intro' ? (
            <section className={css.card}>
              <h1>MergeVerse</h1>
              <p>Drop animals. Two of a kind merge into a bigger one. How big can you go in 60 seconds?</p>
              <button type="button" className={`${css.btn} ${css.gold}`} onClick={() => start.current()}>Play</button>
              <small className={css.touch}>Slide to aim, let go to drop</small>
              <small className={css.mouse}>Move to aim, click to drop. Or use the arrow keys and Space.</small>
            </section>
          ) : null}
          {phase === 'intro' ? null : <h1 className="sr-only">MergeVerse</h1>}
        </div>
      </div>
      <div aria-live="polite" className={css.over} data-on={phase === 'over' || undefined} onClickCapture={(e) => { if (performance.now() - endedAt.current < 700) { e.preventDefault(); e.stopPropagation(); } }}>{phase === 'over' && result ? (
        <section className={css.card}>
          <div>
            <Animal l={result.animal} className={css.star} />
            <h2>{result.full ? 'Board full!' : 'Time’s up!'}</h2>
            <p>Your biggest was {/^[AEIOU]/.test(NAMES[result.animal]) ? 'an' : 'a'} <b>{NAMES[result.animal]}</b>.</p>
            <p className={css.score}>{result.score.toLocaleString('en')}</p>
            <p>{result.record ? 'That’s your best score' : `Your best is ${result.top.toLocaleString('en')}`}</p>
          </div>
          <div>
            <button ref={again} type="button" className={`${css.btn} ${css.gold}`} onClick={() => start.current()}>Play again</button>
            <p className={css.more}>There’s more to see here</p>
            <nav aria-label="More on this site" className={css.ways}>
              {WAYS.map(([href, label]) => <Link key={href} href={href} className={css.pill}>{label}</Link>)}
              <Link href={home} className={css.back}>Back to the dive</Link>
            </nav>
          </div>
        </section>
      ) : null}</div>
    </div>
  );
}
