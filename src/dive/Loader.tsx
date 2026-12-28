import css from './dive.module.css';

const LINES = ['Building your submarine…', 'Raising the island…', 'Waking the whale…', 'Filling the ocean…'];

const Sub = () => (
  <svg viewBox="0 0 240 170" aria-hidden="true">
      <g>
        <g><path d="M196 98c0-22-22-38-54-38-38 0-72 18-96 32v12c24 14 58 28 96 28 32 0 54-12 54-34z" fill="#ffc23c" /><path d="M192 112c-8 14-26 20-50 20-38 0-72-14-96-28v-2c50 14 100 18 146 10z" fill="#ef7f2e" /></g>
        <g><path d="M78 66q18-24 48-22 18 2 24 16z" fill="#6f86e8" /><path d="M72 68q40-10 80-8" stroke="#43368f" strokeWidth="6" strokeLinecap="round" fill="none" /><ellipse cx="112" cy="142" rx="42" ry="8" fill="#43368f" /></g>
        <g><circle cx="82" cy="95" r="10" fill="#43368f" /><circle cx="82" cy="95" r="7" fill="#ffd98a" /><circle cx="108" cy="95" r="11" fill="#43368f" /><circle cx="108" cy="95" r="8" fill="#ffd98a" /></g>
        <g><path d="M146 63q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M146 79q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M146 95q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M146 111q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M156 55q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 71q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 87q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 103q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 118q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><ellipse cx="190" cy="107" rx="10" ry="7" fill="#fff3da" /><ellipse cx="196" cy="98" rx="5" ry="4" fill="#2a1a52" /><circle cx="175" cy="86" r="10" fill="#43368f" /><circle cx="175" cy="86" r="7" fill="#fff0b8" /><path d="M163 78q10-8 22-2" stroke="#ef7f2e" strokeWidth="5" strokeLinecap="round" fill="none" /></g>
        <g><path d="M146 126l24 14 26-6" fill="none" stroke="#43368f" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><path d="M194 134q10-18 28-10l-14 8M194 134q14 12 28 2l-14-4" fill="#ef7f2e" /></g>
        <g><path d="M70 82L40 56l-8 4 10 34zM70 112L42 126l0-24z" fill="#ef7f2e" /><rect x="30" y="80" width="13" height="36" rx="5" fill="#ffc23c" /></g>
        <g><ellipse cx="27" cy="86" rx="4" ry="11" fill="#fff3da" /><ellipse cx="27" cy="108" rx="4" ry="11" fill="#fff3da" /></g>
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
