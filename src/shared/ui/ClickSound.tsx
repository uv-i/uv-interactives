'use client';

import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

/** One sound setting for the whole site: the dive, the arcade and the buttons. */
const KEY = 'uvi-sound', MUSIC_KEY = 'uvi-music';   // the music has its own: only the dive plays any
const read = (key: string) => { try { return localStorage.getItem(key) === 'off'; } catch { return false; } };
const save = (key: string, off: boolean) => { try { localStorage.setItem(key, off ? 'off' : 'on'); } catch { /* lasts for this page only */ } };
export const readMuted = () => read(KEY), saveMuted = (m: boolean) => save(KEY, m), readNoMusic = () => read(MUSIC_KEY), saveNoMusic = (m: boolean) => save(MUSIC_KEY, m);

let ctx: AudioContext | null = null;
/** A short wooden knock sliding from one pitch to another. Above 200 Hz, or phones cannot play it. */
function knock(from: number, to: number, at = 0, gain = 0.07) {
  try { ctx ??= new AudioContext(); } catch { return; }
  void ctx.resume();
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + 0.07);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.12);
}
const tap = () => knock(620, 420), up = () => { knock(440, 520); knock(660, 780, 0.055); }, down = () => { knock(660, 560); knock(440, 370, 0.055); };

/**
 * Sounds for every button, link and menu, from one listener. No hover sounds: they fire when nobody asked for anything.
 * A part of the page with `data-quiet` stays silent. The dive uses it until the Sound light, because that silence is the lesson.
 */
export function ClickSound() {
  useEffect(() => {
    // Capture phase: a switch still shows the state it is leaving.
    const click = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('a[href], button, summary');
      if (!el || el.closest('[data-quiet]') || readMuted()) return;
      const was = el.tagName === 'SUMMARY' ? String((el.parentElement as HTMLDetailsElement).open) : el.getAttribute('aria-expanded') ?? el.getAttribute('aria-pressed');
      if (was === 'false') up(); else if (was === 'true') down(); else tap();
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);
  return null;
}

export function SoundSwitch() {
  const [muted, setMuted] = useState(false);
  useEffect(() => setMuted(readMuted()), []);
  const flip = () => { saveMuted(!muted); setMuted(!muted); if (muted) up(); };
  return (
    <button type="button" data-quiet onClick={flip} className="link inline-flex min-h-11 items-center gap-1.5">
      {muted ? <VolumeX aria-hidden className="h-5 w-5" /> : <Volume2 aria-hidden className="h-5 w-5" />}{muted ? 'Turn sound on' : 'Turn sound off'}
    </button>
  );
}
