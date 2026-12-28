import css from './dive.module.css';

const LINES = ['Building your submarine…', 'Fitting the propeller…', 'Waking the lion…', 'Filling the ocean…'];

/**
 * Shown from the first byte of HTML until the 3D has drawn a frame. Pure CSS on purpose:
 * it moves before any script has arrived, and keeps moving while the world is being built,
 * because transform and opacity animations run off the main thread.
 * It tells the site's story early: a grey box goes in, a submarine comes out.
 */
export function Loader({ gone }: { gone: boolean }) {
  return (
    <div className={css.loader} data-gone={gone || undefined} role="status" aria-label={gone ? undefined : 'Building your submarine'}>
      <svg viewBox="0 0 240 170" aria-hidden="true">
        <g className={css.bob}>
          <rect className={css.block} x="50" y="62" width="140" height="62" rx="4" fill="#9aa0ac" />
          <g className={css.part} style={{ animationDelay: '0.5s' }}><path d="M196 98c0-22-22-38-54-38-38 0-72 18-96 32v12c24 14 58 28 96 28 32 0 54-12 54-34z" fill="#ffc23c" /><path d="M192 112c-8 14-26 20-50 20-38 0-72-14-96-28v-2c50 14 100 18 146 10z" fill="#ef7f2e" /></g>
          <g className={css.part} style={{ animationDelay: '0.85s' }}><path d="M78 66q18-24 48-22 18 2 24 16z" fill="#6f86e8" /><path d="M72 68q40-10 80-8" stroke="#43368f" strokeWidth="6" strokeLinecap="round" fill="none" /><ellipse cx="112" cy="142" rx="42" ry="8" fill="#43368f" /></g>
          <g className={css.part} style={{ animationDelay: '1.2s' }}><circle cx="82" cy="95" r="10" fill="#43368f" /><circle cx="82" cy="95" r="7" fill="#ffd98a" /><circle cx="108" cy="95" r="11" fill="#43368f" /><circle cx="108" cy="95" r="8" fill="#ffd98a" /></g>
          <g className={css.part} style={{ animationDelay: '1.55s' }}><path d="M146 63q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M146 79q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M146 95q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M146 111q-26 1-32 9q6 8 32 9z" fill="#d9601f" /><path d="M156 55q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 71q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 87q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 103q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><path d="M156 118q-26 1-32 9q6 8 32 9z" fill="#ef7f2e" /><ellipse cx="190" cy="107" rx="10" ry="7" fill="#fff3da" /><ellipse cx="196" cy="98" rx="5" ry="4" fill="#2a1a52" /><circle cx="175" cy="86" r="10" fill="#43368f" /><circle cx="175" cy="86" r="7" fill="#fff0b8" /><path d="M163 78q10-8 22-2" stroke="#ef7f2e" strokeWidth="5" strokeLinecap="round" fill="none" /></g>
          <g className={css.part} style={{ animationDelay: '1.9s' }}><path d="M146 126l24 14 26-6" fill="none" stroke="#43368f" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><path d="M194 134q10-18 28-10l-14 8M194 134q14 12 28 2l-14-4" fill="#ef7f2e" /></g>
          <g className={css.part} style={{ animationDelay: '2.2s' }}><path d="M70 82L40 56l-8 4 10 34zM70 112L42 126l0-24z" fill="#ef7f2e" /><rect x="30" y="80" width="13" height="36" rx="5" fill="#ffc23c" /></g>
          <g className={css.screw}><ellipse cx="27" cy="86" rx="4" ry="11" fill="#fff3da" /><ellipse cx="27" cy="108" rx="4" ry="11" fill="#fff3da" /></g>
        </g>
        {[[24, 0], [14, 0.5], [30, 1]].map(([x, d]) => <circle key={d} className={css.bubble} style={{ animationDelay: `${2.3 + d}s` }} cx={x} cy="96" r="5" fill="none" stroke="#fff8ea" strokeWidth="2.5" />)}
      </svg>
      <p aria-hidden="true">{LINES.map((l, i) => <span key={l} style={{ animationDelay: `${i * 1.3}s` }} data-last={i === LINES.length - 1 || undefined}>{l}</span>)}</p>
    </div>
  );
}
