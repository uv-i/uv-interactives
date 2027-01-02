'use client';

import { type FocusEvent, type MouseEvent, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ChevronUp, ArrowDown, Check, Gamepad2, Menu, MousePointer2, Music, Pointer, Rotate3d, RotateCcw, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { readMuted, readNoMusic, saveMuted, saveNoMusic } from '@/shared/ui/ClickSound';
import { detectQuality } from '@/shared/quality/detectQuality';
import { NOTES, STOPS, TOYS } from './copy';
import { Loader } from './Loader';
import type { DiveApi } from './engine';
import { LAYERS } from './sim';
import { recordDive } from './funnel';
import { readDive, saveDive, useDive, type Saved } from './store';
import { NAV, WAYS } from '@/shared/ways';
import css from './dive.module.css';

/** The arcade is opened from the ending, and `?end` brings the player back to it. */
const ARCADE = '/arcade?from=dive';
/** 'studio': the room can be seen, and the ocean is still being built. */
type Boot = 'loading' | 'studio' | 'ready' | 'flat';
/**
 * Draws nothing. It makes Next put preload links for the 3D code in the page's HTML, so it downloads beside React instead
 * of after it. why not a normal import: every page that links here would then fetch the 3D code too.
 */
const Preload3D = dynamic(() => import('./engine').then(() => () => null));

export function Dive() {
  const { mode, count, ended, pearls, toggles, muted, noMusic, note, toy, looking } = useDive();
  const [boot, setBoot] = useState<Boot>('loading');
  const [built, setBuilt] = useState(0), [back, setBack] = useState(false);   // 0..1, real build stages; back = opened at the ending, with no studio to look at meanwhile
  const [menu, setMenu] = useState(false);
  const [read, setRead] = useState<number | null>(null);   // an earlier layer reopened from the list
  const [touch, setTouch] = useState(false);
  const [fold, setFold] = useState(false), [asked, setAsked] = useState(0), card = useRef<HTMLDivElement>(null);   // the card says its piece, then folds to one line; asked = opened again by hand
  const [saved, setSaved] = useState<Saved | null>(null);   // read after mount: the server cannot know it
  const helm = useRef<HTMLDivElement>(null), ending = useRef<HTMLHeadingElement>(null), menuBtn = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null), tag = useRef<HTMLDivElement>(null), play = useRef<HTMLAnchorElement>(null), coach = useRef<HTMLDivElement>(null), tether = useRef<HTMLDivElement>(null), needle = useRef<SVGPathElement>(null), metres = useRef<HTMLElement>(null);
  const router = useRouter(), [leaving, setLeaving] = useState(false);
  const api = useRef<DiveApi | null>(null), queued = useRef<((a: DiveApi) => void) | null>(null);

  useEffect(() => {
    const q = detectQuality(); let gone = false;
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    setSaved(readDive());
    const sea = Math.floor(Number(new URLSearchParams(location.search).get('sea')));
    const seed = sea >= 1 && sea <= 9999 ? sea : 1 + Math.floor(Math.random() * 9999);
    const back = new URLSearchParams(location.search).has('end'); setBack(back);
    useDive.setState({ ...useDive.getInitialState(), muted: readMuted(), noMusic: readNoMusic(), ...(back && q.enable3D ? { mode: 'sail', count: 6, ended: true } : {}) });
    if (!q.enable3D) { setBoot('flat'); return; }
    import('./engine').then(async ({ createDive }) => {
      if (gone || !canvas.current) return;
      const made = await createDive({ canvas: canvas.current, tag: tag.current!, play: play.current!, coach: coach.current!, tether: tether.current!, needle: needle.current!, metres: metres.current! }, { tier: q.tier, seed, room: !back }, (k) => { if (!gone) setBuilt(k); }, () => { if (!gone) setBoot('studio'); });
      if (gone) { made.dispose(); return; }
      api.current = made;
      if (process.env.NODE_ENV === 'development' || location.search.includes('debug')) (window as unknown as { dive: DiveApi }).dive = api.current;
      setBoot('ready');
      if (readNoMusic()) made.muteMusic(true);
      if (back || readMuted()) made.mute(readMuted());   // coming back, unmuted: wakes the sound, as this visitor has already pressed something
      queued.current?.(made);
    }).catch((err) => { console.error(err); if (!gone) setBoot('flat'); });
    return () => { gone = true; api.current?.dispose(); api.current = null; };
  }, []);

  useEffect(() => setRead(null), [count, mode]);
  // The steering instructions stay until the first light is caught. After that a card gets out of the way by itself, but never while it is being used.
  useEffect(() => {
    setFold(false); if (!count || ended) return;
    let id = 0; const using = `:active, :focus-visible, :has(:focus-visible)${touch ? '' : ', :hover'}`;   // a finger leaves :hover behind after it lifts
    const tidy = () => { if (card.current?.matches(using)) id = window.setTimeout(tidy, 1500); else setFold(true); };
    id = window.setTimeout(tidy, note === null ? 6000 : 9000); return () => clearTimeout(id);
  }, [count, read, note, toy, asked, ended, touch]);
  useEffect(recordDive, []);
  useEffect(saveDive, []);
  // The dive lives at the home page's own address, so it gets its own step in the history: the phone's back button then leaves
  // the dive, not the site. Next's own fields in history.state are kept by its patched pushState.
  const stale = useRef(false);
  useEffect(() => {
    const inDive = () => Boolean(history.state?.dive);
    if (inDive() && !stale.current && !location.search.includes('end')) { stale.current = true; history.back(); }   // reloaded, or back from another page: the opening is showing, so drop the dive's step
    const off = useDive.subscribe((s, was) => { if (was.mode === 'hero' && s.mode !== 'hero' && !inDive()) history.pushState({ dive: true }, '', '/'); });
    const pop = () => { if (!inDive() && useDive.getState().mode !== 'hero') home(); };
    addEventListener('popstate', pop); return () => { off(); removeEventListener('popstate', pop); };
  }, []);

  const run = (go: (a: DiveApi) => void) => { setMenu(false); if (api.current) go(api.current); else queued.current = go; };   // pressed before it is built: runs when it is
  const begin = (m: 'sail' | 'scroll', from = 0) => { if (location.search.includes('end')) history.replaceState(null, '', '/'); run((a) => a.begin(m, from)); };
  const home = () => {
    if (new URLSearchParams(location.search).has('end') || !api.current) return;
    if (!api.current.room) { location.assign('/'); return; }   // opened at the ending: the studio was never loaded
    setMenu(false); api.current.home(); setSaved(readDive());
    requestAnimationFrame(() => (dock.current?.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true }));
  };
  /** The dive is on the home page itself, so a plain link to it does nothing: leave the dive instead. Lights already found are kept. */
  const goHome = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !api.current || leaving) return;
    e.preventDefault(); setMenu(false); if (mode === 'hero') { api.current.front(); return; }
    if (history.state?.dive) history.back(); else { history.replaceState(null, '', '/'); home(); }
  };
  const found = saved?.count ?? 0, done = saved?.done ?? false;
  const diving = mode !== 'hero' && !ended, shown = read ?? count - 1, stop = shown >= 0 ? STOPS[shown] : null, next = STOPS[count];
  const heard = !muted && (ended ? toggles.sound : diving && count > LAYERS.indexOf('sound'));   // the buttons are silent too until the Sound light

  // The button just pressed is gone from the page, so the keyboard has to be put somewhere that makes sense.
  useEffect(() => { if (diving) helm.current?.focus({ preventScroll: true }); else if (ended) ending.current?.focus({ preventScroll: true }); }, [diving, ended]);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); menuBtn.current?.focus(); } };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [menu]);

  // Turned or zoomed, the words step aside and the buttons glide to a dock at the bottom centre. Where that is depends on
  // the window, so it is measured from the row's own place, leaving out the glide it may already be doing.
  const dock = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!looking) return;
    const place = () => {
      const el = dock.current; if (!el) return;
      const r = el.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(el).transform), wide = innerWidth >= innerHeight * 1.25, k = wide ? 0.84 : 1;
      el.style.setProperty('--dx', `${innerWidth / 2 - (wide ? 32 : 0) - (r.left + r.width / 2 - m.e)}px`);
      el.style.setProperty('--dy', `${innerHeight - 26 - (el.offsetHeight * k) / 2 - (r.top + r.height / 2 - m.f)}px`);
    };
    place(); addEventListener('resize', place); return () => removeEventListener('resize', place);
  }, [looking]);
  const front = () => { api.current?.front(); (dock.current?.querySelector('button, a') as HTMLElement | null)?.focus({ preventScroll: true }); };
  const reset = <button type="button" className={`${css.pill} ${css.reset}`} aria-label="Reset the view" title="Reset the view" onClick={front}><RotateCcw /></button>;
  /** Tab reached something that has stepped aside: bring the words back so it can be seen. */
  const seen = (e: FocusEvent) => { if (looking && !dock.current?.contains(e.target)) api.current?.front(); };

  // Leaves the ending behind in the history, so the phone's own back button returns to it too.
  const toArcade = () => history.replaceState(null, '', '/?end');

  /** Links to Games, Dev Lab and Contact: the camera flies there first, a wave covers the screen, and the page comes up behind it. */
  const fly = (e: MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !api.current || boot !== 'ready' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault(); if (leaving) return;
    setMenu(false); setLeaving(true); router.prefetch(to); api.current.leave(to); setTimeout(() => router.push(to), 980);
  };

  /** Two switches: the music, and everything else you hear. */
  const ears = (
    <div className={css.ears} role="group" aria-label="Sound">
      <button type="button" className={css.pill} aria-pressed={!noMusic} data-off={noMusic || undefined} onClick={() => { api.current?.muteMusic(!noMusic); saveNoMusic(!noMusic); }}><Music /><span>Music</span></button>
      <button type="button" className={css.pill} aria-pressed={!muted} data-off={muted || undefined} onClick={() => { api.current?.mute(!muted); saveMuted(!muted); }}>{muted ? <VolumeX /> : <Volume2 />}<span>Sounds</span></button>
    </div>
  );

  const nav = (
    <header className={css.top}>
      <Link href="/" onClick={goHome} className={css.brand} aria-label="UV Interactives, home"><Image src="/uv-mark.png" alt="" width={44} height={70} priority /><span>UV Interactives</span></Link>
      <nav aria-label="Main" className={css.links}>{NAV.map(([href, label]) => <Link key={href} href={href} onClick={(e) => fly(e, href)} className={css.pill}>{label}</Link>)}</nav>
      <button ref={menuBtn} type="button" className={`${css.pill} ${css.menuBtn}`} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X aria-hidden /> : <Menu aria-hidden />}{menu ? 'Close' : 'Menu'}</button>
      {menu ? <nav aria-label="Mobile menu" className={`${css.clay} ${css.sheetNav}`}>{NAV.map(([href, label, what]) => <Link key={href} href={href} onClick={(e) => fly(e, href)}>{label}<small>{what}</small></Link>)}</nav> : null}
    </header>
  );

  if (boot === 'flat') return (
    <div className={`${css.root} ${css.flat}`}>
      {nav}
      <picture><source media="(max-aspect-ratio: 5/4)" srcSet="/dive/studio-m.jpg" /><img src="/dive/studio.jpg" alt="A game studio, cut open like a doll's house. A developer types code at the desk, and a block of ocean with a gold submarine rises out of the big monitor, half of it still grey boxes." /></picture>
      <div className={css.flatBody}>
        <h1>Playable worlds, built with code and craft.</h1>
        <p>A game starts as grey boxes. Each of these layers turns it into something you want to keep playing.</p>
        <ol>{STOPS.map((s) => <li key={s.name} className={css.clay}><h2>{s.name}</h2><p>{s.line}</p><Link href={s.href}>{s.learn}</Link></li>)}</ol>
        <div className={css.flatWays}>{WAYS.map(([href, label], i) => <Link key={href} className={`${css.btn} ${i ? '' : css.gold}`} href={href}>{label}</Link>)}</div>
      </div>
    </div>
  );

  return (
    <div className={css.root} data-mode={mode} data-ended={ended || undefined} data-looking={looking || undefined} data-leaving={leaving || undefined} data-quiet={!heard || undefined}>
      <div className={css.stage}>
        <canvas ref={canvas} className={css.canvas} data-on={boot !== 'loading' || undefined} aria-hidden="true" />
        {nav}
        {back ? <Loader gone={boot === 'ready'} built={built} /> : null}
        <Preload3D />

        {mode === 'hero' ? (
          <section className={css.hero} onFocus={seen}>
            <h1>Playable worlds, built with code and craft.</h1>
            {found || done ? <p>Welcome back. {found && !done ? `${found} of 6 lights found. ` : ''}{done ? <button type="button" onClick={() => run((a) => a.end())}>Skip to the ending</button> : <button type="button" onClick={() => begin('sail')}>Start over</button>}</p> : null}
            <div ref={dock} className={css.cta}>
              <button type="button" className={`${css.btn} ${css.gold}`} onClick={() => begin(found ? saved!.mode : 'sail', found)}>{found ? 'Continue' : done ? 'Dive again' : 'Start'}</button>
              <Link className={css.btn} href="/games" onClick={(e) => fly(e, '/games')}>See the games</Link>
              {reset}
            </div>
          </section>
        ) : null}

        <aside className={`${css.clay} ${css.depth}`} data-hide={!diving || undefined} aria-label="Dive progress">
          <svg viewBox="0 0 160 160" aria-hidden="true">
            <defs><linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffe7a3" /><stop offset=".45" stopColor="#c98a2f" /><stop offset=".65" stopColor="#8c5a1c" /><stop offset="1" stopColor="#f0c266" /></linearGradient></defs>
            <circle cx="80" cy="80" r="76" fill="url(#brass)" /><circle cx="80" cy="80" r="64" fill="#fff3d6" />
            {Array.from({ length: 11 }, (_, i) => <path key={i} d="M80 22v8" stroke="#2a1466" strokeWidth="4" strokeLinecap="round" transform={`rotate(${-130 + i * 26} 80 80)`} />)}
            <path ref={needle} d="M80 80V40" stroke="#d2381f" strokeWidth="6" strokeLinecap="round" /><circle cx="80" cy="80" r="8" fill="#2a1466" />
          </svg>
          <p className={css.metres}><b ref={metres}>9 m</b> deep</p>
          <p className={css.tally}>{count} of 6 lights</p>
          <ol>{STOPS.map((s, i) => (
            <li key={s.name} data-done={i < count || undefined} data-now={i === count || undefined}>
              {i < count ? <button type="button" aria-expanded={shown === i} onClick={() => { useDive.setState({ note: null }); setRead(i); setAsked((n) => n + 1); }}><i><Check strokeWidth={4} /></i><span>{s.name}</span></button> : <div><i /><span>{s.name}</span></div>}
            </li>
          ))}</ol>
          {pearls && count >= 5 ? <p className={css.pearls}>{pearls} {pearls === 1 ? 'pearl' : 'pearls'}</p> : null}
        </aside>

        <div ref={tether} className={css.tether} aria-hidden="true" />
        <div ref={tag} className={css.tag} aria-hidden="true">{next?.name}</div>
        <Link ref={play} href={ARCADE} prefetch={false} onClick={toArcade} className={css.play} tabIndex={-1} aria-hidden="true"><Gamepad2 /><span>Play<b> MergeVerse</b></span></Link>
        <div ref={coach} className={css.coach} aria-hidden="true"><span>{touch ? <Pointer /> : <MousePointer2 />}</span></div>

        {/* Arrow keys steer from anywhere on the page. role="application" is what makes a screen reader pass them on. */}
        {diving ? <>
          <h1 className="sr-only">Bring the light back</h1>
          <div ref={helm} tabIndex={-1} role="application" aria-label={mode === 'sail' ? 'The submarine. Steer with the arrow keys, or press Tab for a button that steers for you.' : 'The dive. Page Down goes deeper, or press Tab for a button that takes you to the next light.'} className="sr-only" />
          {next ? <button type="button" className={`${css.pill} ${css.gold} ${css.peek}`} onClick={() => api.current?.next()}>Take me to the next light: {next.name}</button> : null}
        </> : null}
        <div aria-live="polite" className={css.cardWrap}>
          {diving && fold && next ? (
            <button type="button" className={`${css.clay} ${css.folded}`} aria-expanded={false} onClick={() => { setAsked((n) => n + 1); requestAnimationFrame(() => card.current?.focus()); }}>
              <i />Next: {next.name}<span>{note !== null ? 'Note' : stop?.name}<ChevronUp aria-hidden="true" /></span>
            </button>
          ) : diving ? (
            <div ref={card} tabIndex={-1} key={`${count}-${shown}-${note}-${asked}`} className={`${css.clay} ${css.card}`}>
              {note !== null ? <><b>A note in a bottle</b><span>“{NOTES[note % NOTES.length]}”</span></>
                : stop ? <><b>{stop.name} added</b><span>{stop.line}</span>{shown === count - 1 && TOYS[shown] ? <label className={css.toy}><b>{TOYS[shown].name}</b><small aria-hidden="true">{TOYS[shown].from}</small><input type="range" min={0} max={1} step={0.01} value={toy} aria-valuetext={toy < 0.15 ? TOYS[shown].from : toy > 0.85 ? TOYS[shown].to : toy > 0.45 && toy < 0.55 ? 'Normal' : `${Math.round(toy * 100)}%`} onChange={(e) => api.current?.toy(Number(e.target.value))} /><small aria-hidden="true">{TOYS[shown].to}</small></label> : null}{shown < 5 ? <Link href={stop.href} target="_blank">Learn it: {stop.learn}</Link> : null}</>
                : <><b>{mode === 'scroll' ? (touch ? 'Swipe up to dive' : 'Scroll down to dive') : touch ? 'Hold and drag to steer' : 'Hold the mouse to steer'}</b>
                  <span>{mode === 'scroll' ? 'Every gold light on the way adds a layer to this grey game.' : `${touch ? 'The sub follows your finger.' : 'The sub follows it. Arrow keys work too.'} Catch the gold light, the first of six.`}</span></>}
              {next && !stop && note === null ? <p className={css.next}><i />Next: {next.name}{mode === 'sail' ? <small>follow the gold dots</small> : null}</p> : null}
            </div>
          ) : null}
        </div>

        {diving ? (
          <div className={css.tools}>
            <button type="button" className={css.pill} onClick={() => api.current?.swap(mode === 'sail' ? 'scroll' : 'sail')}>{mode === 'sail' ? <><ArrowDown /> Scroll instead</> : <><Gamepad2 /> Steer instead</>}</button>
            {count > LAYERS.indexOf('sound') ? ears : null}
            {count >= 5 && mode === 'sail' ? <button type="button" className={`${css.pill} ${css.gold}`} onClick={() => api.current?.dash()}><Zap /> Dash{touch ? '' : ' (Space)'}</button> : null}
          </div>
        ) : null}

        {ended ? (
          <section className={css.end} onFocus={seen}>
            <h1 ref={ending} tabIndex={-1}>The light is back</h1>
            <p>Six lights turned grey boxes into a game. Switch one off to see what it was doing.</p>
            <div className={css.toggles} role="group" aria-label="Game layers">
              {LAYERS.map((l, i) => <button key={l} type="button" className={css.pill} aria-pressed={toggles[l]} onClick={() => useDive.setState((s) => ({ toggles: { ...s.toggles, [l]: !s.toggles[l] } }))}>{STOPS[i].name}</button>)}
            </div>
            <div ref={dock} className={css.cta}>
              {WAYS.map(([href, label], i) => <Link key={href} className={`${css.btn} ${i ? '' : css.gold}`} href={href} onClick={(e) => fly(e, href)}>{label}</Link>)}
              {reset}
            </div>
            <div className={css.again}>
              <button type="button" onClick={() => begin('sail')}>Dive again</button>
              <Link href={ARCADE} prefetch={false} onClick={toArcade}>Play MergeVerse</Link>
              {ears}
            </div>
          </section>
        ) : null}

        {leaving ? <div className={css.wash} aria-hidden="true" /> : null}
        {mode === 'hero' && !back && boot !== 'ready' ? <p className={`${css.pill} ${css.lookHint}`} role="status">Building the ocean… <span aria-hidden="true">{Math.round(built * 100)}%</span></p> : null}
        {!diving && boot === 'ready' ? <p className={`${css.pill} ${css.lookHint}`}><Rotate3d />{touch ? 'One finger turns it, two zoom and move' : 'Drag to turn, scroll to zoom, middle-drag to move'}</p> : null}
      </div>
    </div>
  );
}
