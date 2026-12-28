import type { CSSProperties, ReactNode } from 'react';
import { Swim } from './Swim';

/**
 * The page's own ocean: a waterline under the heading, darker the further you scroll, and a sea floor above the footer.
 * The corals are drawn by Swim.tsx, which also brings in the 3D animals once the page is ready. `out` = how far from land this page's sea floor is; left out = in between.
 */
export function Sea({ children, out }: { children: ReactNode; out?: 'near' | 'deep' }) {
  return (
    <div className="sea" data-out={out}>
      <div className="sea-life" aria-hidden="true">
        <i className="sea-wave sea-wave-back" /><i className="sea-wave" />
        <i className="sea-ray" /><i className="sea-ray" /><i className="sea-ray" />
        {/* Haze drifting in front of the animals. */}
        <i className="sea-mist" /><i className="sea-mist" /><i className="sea-mist" />
        {[8, 23, 41, 58, 72, 90].map((x, i) => <b key={x} className="sea-bubble" style={{ left: `${x}%`, top: `${18 + ((i * 37) % 78)}%`, '--s': `${10 + (i % 3) * 7}px`, '--t': `${9 + (i % 4) * 2}s`, '--d': `-${i * 2.3}s` } as CSSProperties} />)}
        <i className="sea-floor" />
        <Swim />
      </div>
      {children}
    </div>
  );
}
