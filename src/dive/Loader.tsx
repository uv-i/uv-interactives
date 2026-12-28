import css from './dive.module.css';

const LINES = ['Building your submarine…', 'Raising the island…', 'Waking the whale…', 'Filling the ocean…'];

const Sub = () => (
  <svg viewBox="0 0 240 170" aria-hidden="true">
      <g>
        <path d="M52 74L26 44l14-2 30 24z" fill="#ef7f2e" /><path d="M76 38v24M76 39h9" stroke="#43368f" strokeWidth="5" strokeLinecap="round" /><circle cx="76" cy="34" r="4" fill="#ff8f7a" />
        <path d="M44 138h104" stroke="#ffc23c" strokeWidth="14" strokeLinecap="round" /><path d="M150 138h12" stroke="#2a2458" strokeWidth="14" strokeLinecap="round" /><path d="M72 118v14M118 118v14" stroke="#43368f" strokeWidth="10" />
        <path d="M34 84C60 60 92 50 142 50l8 74C104 126 60 116 34 98z" fill="#ffc23c" /><path d="M40 103c30 14 66 20 109 21l-1-13c-42 0-78-4-108-8z" fill="#43368f" /><path d="M96 64q22-10 38 0-6 12-28 8z" fill="#2a2458" />
        <circle cx="166" cy="86" r="39" fill="#8fb4ff" /><path d="M129 100a39 39 0 0 0 74 0z" fill="#ffc23c" /><path d="M150 100V66M150 99h16" stroke="#fff3da" strokeWidth="10" strokeLinecap="round" /><path d="M178 98l10-8" stroke="#43368f" strokeWidth="8" strokeLinecap="round" /><path d="M176 58q14 4 18 18" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M140 46l12 82" stroke="#2a2458" strokeWidth="9" strokeLinecap="round" />
        <rect x="22" y="68" width="24" height="44" rx="8" fill="#ffc23c" /><rect x="31" y="66" width="6" height="48" rx="3" fill="#43368f" /><rect x="106" y="86" width="20" height="36" rx="7" fill="#ffc23c" stroke="#43368f" strokeWidth="3" /><rect x="113" y="84" width="6" height="40" rx="3" fill="#43368f" />
        <path d="M128 128l24 20 34-6" fill="none" stroke="#43368f" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="152" cy="148" r="4" fill="#ffc23c" /><path d="M186 142q8-22 34-14l-16 8M186 142q16 16 36 2l-18-4" fill="#ef7f2e" /><circle cx="176" cy="128" r="8" fill="#fff0b8" stroke="#43368f" strokeWidth="4" />
      </g>
    </svg>
);

/**
 * Shown from the first byte of HTML until the 3D has drawn a frame.
 * A grey submarine is painted from tail to nose, and the paint is the real progress: a third of it
 * creeps in while the scripts download (nothing can be measured yet), the rest follows the build stages.
 * The bobbing and the bubbles never stop, so "slow" and "stuck" do not look the same.
 * The paint is two boxes sliding against each other instead of a clip-path, because transforms
 * keep moving while the main thread is busy.
 */
export function Loader({ gone, built }: { gone: boolean; built: number }) {
  const line = Math.min(LINES.length - 1, Math.floor(built * LINES.length));
  return (
    <div className={css.loader} data-gone={gone || undefined} style={{ '--built': built } as React.CSSProperties} role="status" aria-label={gone ? undefined : 'Building your submarine'}>
      <div className={css.bob} aria-hidden="true">
        <div className={css.bare}><Sub /></div>
        <div className={css.paint}><div><Sub /></div></div>
        {[0, 0.5, 1].map((d) => <i key={d} className={css.bubble} style={{ animationDelay: `${d}s` }} />)}
      </div>
      <p aria-hidden="true"><span key={line}>{LINES[line]}</span></p>
      <small aria-hidden="true">Still going. Your connection is a bit slow.</small>
    </div>
  );
}
