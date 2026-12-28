import { pageview } from '@vercel/analytics';
import { STOPS } from './copy';
import { useDive } from './store';

/** Every stage a visitor has passed, in order, for a given state of the dive. */
export function stages(mode: 'hero' | 'sail' | 'scroll', count: number, ended: boolean) {
  if (mode === 'hero') return [];
  const names = STOPS.slice(0, count).map((s, i) => `${i + 1}-${s.name.toLowerCase().replaceAll(' ', '-')}`);
  return [`start-${mode}`, ...names, ...(ended ? ['end'] : [])];
}

/**
 * Shows where people quit: the views of /dive/3-sound against /dive/4-light and so on.
 * Each stage counts once per page load, so diving again does not hide an early exit.
 * why page views and not custom events: Vercel only takes custom events on paid plans.
 * ponytail: up to 8 views per finished dive, from a free allowance of 50,000 a month. Send fewer stages if it runs out.
 */
export function recordDive() {
  // Coming back from the arcade opens at the ending: those stages were counted on the way down.
  const at = useDive.getState(), sent = new Set(stages(at.mode, at.count, at.ended));
  return useDive.subscribe((s, was) => {
    // Continuing or skipping to the ending: the lights before that were counted on an earlier visit, or never found.
    if (was.mode === 'hero' && s.count) stages(s.mode, s.count, s.ended).forEach((x) => sent.add(x));
    for (const stage of stages(s.mode, s.count, s.ended)) {
      if (sent.has(stage)) continue;
      sent.add(stage); pageview({ route: `/dive/${stage}`, path: `/dive/${stage}` });
    }
  });
}
