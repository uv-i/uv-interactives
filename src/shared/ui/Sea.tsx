import type { CSSProperties, ReactNode } from 'react';

/** What swims by: picture, width, how deep on the page (%), seconds to cross, head start, and whether it swims left. */
const LIFE = [
  ['golden', 62, 2.5, 38, 6, 0], ['golden', 46, 4, 34, 9, 0], ['golden', 54, 6, 42, 3, 0],
  ['turtle', 170, 15, 64, 30, 0], ['whale', 420, 33, 95, 40, 1],
  ['sweetlips', 74, 46, 44, 20, 0], ['sweetlips', 64, 47, 44, 21.6, 0], ['sweetlips', 72, 48.2, 44, 20.4, 0], ['sweetlips', 60, 46.6, 44, 18.6, 0], ['sweetlips', 66, 49, 44, 19.2, 0],
  ['shark', 300, 57, 70, 12, 0], ['banner', 60, 64, 48, 30, 0], ['banner', 50, 65.6, 47, 32, 0], ['banner', 56, 66.8, 49, 28.5, 0],
  ['hammerhead', 290, 72, 62, 34, 0], ['jelly', 74, 75, 0, 0, 0], ['spotjelly', 62, 79, 0, 3, 0], ['jelly', 58, 84, 0, 5, 0],
] as const;

/**
 * The page's own ocean: a waterline under the heading, darker the further you scroll, and a sea floor above the footer.
 * why pictures and CSS, not the 3D: only `transform` moves, so scrolling stays smooth on a cheap phone and no page here
 * downloads the engine. `out` = how far from land this page's sea floor is; left out = in between.
 * The animals are cut out of the dive's scene (public/sea).
 */
export function Sea({ children, out }: { children: ReactNode; out?: 'near' | 'deep' }) {
  return (
    <div className="sea" data-out={out}>
      <div className="sea-life" aria-hidden="true">
        <i className="sea-wave sea-wave-back" /><i className="sea-wave" />
        <i className="sea-ray" /><i className="sea-ray" /><i className="sea-ray" />
        {LIFE.map(([kind, w, depth, time, wait, left], i) => (
          <span key={i} className={time ? 'sea-swim' : 'sea-hang'} data-left={left || undefined} style={{ top: `${depth}%`, '--t': `${time || 7 + i % 3}s`, '--d': `-${wait}s`, '--x': `${[92, 2, 80][i % 3]}%` } as CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/sea/${kind}.webp`} alt="" width={w} loading="lazy" decoding="async" />
          </span>
        ))}
        {/* Haze drifting in front of the animals, so some are further away than others. */}
        <i className="sea-mist" /><i className="sea-mist" /><i className="sea-mist" />
        {[8, 23, 41, 58, 72, 90].map((x, i) => <b key={x} className="sea-bubble" style={{ left: `${x}%`, top: `${18 + ((i * 37) % 78)}%`, '--s': `${10 + (i % 3) * 7}px`, '--t': `${9 + (i % 4) * 2}s`, '--d': `-${i * 2.3}s` } as CSSProperties} />)}
        <i className="sea-floor" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {(['reef1', 'reef2'] as const).map((n) => <img key={n} className={`sea-reef ${n}`} src={`/sea/${n}.webp`} alt="" loading="lazy" decoding="async" />)}
      </div>
      {children}
    </div>
  );
}
