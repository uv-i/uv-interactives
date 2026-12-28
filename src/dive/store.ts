import { create } from 'zustand';
import type { Layer } from './sim';

/** Only what the interface draws. Per-frame values live inside the engine. */
export interface DiveState {
  mode: 'hero' | 'sail' | 'scroll';
  /** Pickups reached so far, 0..6. The single progress value for both ways through. */
  count: number;
  ended: boolean;
  pearls: number;
  toggles: Record<Layer, boolean>;
  /** The two sound switches: everything but the music, and the music. */
  muted: boolean; noMusic: boolean;
  /** Which note the bottle held, while it is being read. */
  note: number | null;
  /** Where the slider of the light just caught stands, 0..1. 0.5 is the game as designed. */
  toy: number;
  /** Turning or zooming the block right now: the words step back. */
  looking: boolean;
}
export const ALL_ON: Record<Layer, boolean> = { physics: true, art: true, light: true, sound: true, juice: true };
export const useDive = create<DiveState>(() => ({ mode: 'hero', count: 0, ended: false, pearls: 0, toggles: ALL_ON, muted: false, noMusic: false, note: null, toy: 0.5, looking: false }));

/** What a returning visitor gets back. Position, pearls and the reef's seed are not kept: only how many lights, and whether they ever finished. */
export interface Saved { mode: 'sail' | 'scroll'; count: number; done: boolean }
const KEY = 'uvi-dive', NEW: Saved = { mode: 'sail', count: 0, done: false };
export function readDive(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return { mode: v?.mode === 'scroll' ? 'scroll' : 'sail', count: Number.isInteger(v?.count) && v.count > 0 && v.count < 6 ? v.count : 0, done: v?.done === true };
  } catch { return NEW; }   // storage blocked or unreadable: treat them as new
}
/** Notes come in order. How many this visitor has found is all that is kept. */
export function nextNote(): number {
  try { const n = Math.max(0, Math.floor(Number(localStorage.getItem('uvi-notes')))) || 0; localStorage.setItem('uvi-notes', String(n + 1)); return n; } catch { return Math.floor(Math.random() * 1000); }
}
export function saveDive() {
  return useDive.subscribe((s, was) => {
    if (s.mode === 'hero' || (s.count === was.count && s.mode === was.mode && s.ended === was.ended)) return;
    // The sixth light only counts once the ending has come: leaving in between gives it back.
    try { localStorage.setItem(KEY, JSON.stringify({ mode: s.mode, count: s.ended ? 0 : Math.min(s.count, 5), done: s.ended || readDive().done })); } catch { /* nothing is kept, the dive still works */ }
  });
}
