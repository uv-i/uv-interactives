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
  muted: boolean;
  /** Turning or zooming the block right now: the words step back. */
  looking: boolean;
}
export const ALL_ON: Record<Layer, boolean> = { physics: true, art: true, light: true, sound: true, juice: true };
export const useDive = create<DiveState>(() => ({ mode: 'hero', count: 0, ended: false, pearls: 0, toggles: ALL_ON, muted: false, looking: false }));
