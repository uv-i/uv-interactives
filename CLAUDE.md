# Ponytail: Lazy Senior Dev Mode

> The best code is the code you never wrote.

## Core Decision Ladder

Before writing any code, work through this ladder in order:

1. **Does it need to exist?** Apply YAGNI — if it's not needed right now, don't build it.
2. **Is it in the standard library?** Use built-in solutions first.
3. **Is it a native platform feature?** Leverage what the runtime/framework already provides.
4. **Is it already an installed dependency?** Reuse what's already in `package.json`.
5. **Can it be one line?** Prefer a single expression over a function.
6. **Only then:** Write the minimum viable implementation.

## Rules

- No unrequested abstractions, wrappers, or helper utilities.
- No new dependencies when existing ones or stdlib suffice.
- No boilerplate "just in case" — only what the task requires.
- Prefer deletion over addition when both solve the problem.
- Favor simple, edge-case-correct solutions over clever ones.
- When a complex request seems unnecessary, say so before building it.

## Non-negotiable (never skip)

- Input validation at trust boundaries (user input, external APIs).
- Error handling that prevents data loss.
- Security and accessibility requirements.
- Anything the user explicitly requests.

## Testing

Non-trivial logic leaves **one** runnable check — a minimal assert or test file, no frameworks or fixtures. One-liners need no test.

## Comments

Mark intentional simplifications with a `ponytail:` comment noting known limitations and upgrade paths.

```ts
// ponytail: naive O(n²) sort — fine for <100 items, replace with sort() if list grows
```

---

# Caveman: Compressed Communication Mode

> why use many token when few token do trick

## Activation

Triggered by: "caveman mode", "talk like caveman", "less tokens", or `/caveman`. Stays active until "stop caveman" or "normal mode".

## Intensity Levels

- **lite** — drop filler/hedging, keep full sentences and articles
- **full** — remove articles, use fragments and short synonyms (default)
- **ultra** — abbreviate prose only; preserve all code, function names, error strings verbatim

## Rules

- Drop: articles, filler words, pleasantries, hedging language
- Keep: technical terms exact, code blocks unchanged, acronyms, exact error strings
- Never invent undecodable abbreviations
- Preserve user's dominant language
- No self-reference ("me caveman think") or tool-call narration
- No decorative tables or emoji dumps

**Pattern:** `[thing] [action] [reason]. [next step].`

## Auto-Clarity Exceptions

Resume normal style for: security warnings, irreversible action confirmations, multi-step sequences where compression risks misinterpretation.

---

# 3D Environment Template

The 3D world is a **swappable module**. The rest of the site (pages, content,
UI, providers) never imports the environment directly — only the generic mount
does. To replace the world, implement one contract and flip one import.

## Engine vs Environment

**Engine (generic — reuse, don't duplicate):**
- `src/scene/SceneCanvas.tsx` — the `<Canvas>`, tone mapping, shadows, DPR per tier.
- `src/scene/SceneBackdrop.tsx` — lazy/client-only mount, quality gating.
- `src/scene/environment.ts` — the `SceneEnvironment` contract + `activeEnvironment` switch.
- `src/scene/Effects.tsx` — tier-gated post-processing (bloom, vignette).
- `src/scene/DebugCamera.tsx` — `?cam` free camera that logs position/target.
- `src/scene/reveal/` — generic staged-reveal (`Reveal3D` + `revealStore`).
- `src/scene/quality/` — device tier detection.
- `src/scene/models/HModel.tsx` — glTF loader + palette-atlas filtering.

**Environment (world-specific — replace when swapping):**
- `src/scene/ArchipelagoScene.tsx` — ACTIVE world. Lazy-loads the 5 stage glbs + staged reveal.
- `src/scene/ArchipelagoCamera.tsx` — slow auto-orbit (the env's `cameraComponent`).
- `src/scene/archipelago/layout.ts` — `ARCH_MODELS` urls, `ARCH_STAGE`, camera, preload.
- `src/scene/HarbourScene.tsx` + `src/scene/layout.ts` — earlier world, kept as reference.
- `src/scene/Ocean.tsx` — the water shader (shared by both worlds).
- `public/models/archipelago/*.glb` (islands/peaks/structures/flora/dock), `public/textures/uvi_palette.png`.
- Blender source of truth: `D:\uvi\Blender\uvi_website\UVI_Harbour.blend` (`UVI_World` scene; `UVI_Preview` for harbour).

## The contract

```ts
// src/scene/environment.ts
export interface SceneEnvironment {
  Scene: ComponentType;                 // owns its lights/models/reveal/sky/fog/effects
  camera: { position: [number,number,number]; target: [number,number,number]; fov: number };
  stations: Station[];                  // scroll waypoints for the default CameraRig
  cameraComponent?: ComponentType;      // optional custom camera (e.g. orbit) — replaces CameraRig
}
export const activeEnvironment: SceneEnvironment = {
  Scene: ArchipelagoScene, camera: ARCH_CAMERA, stations: ARCH_STATIONS, cameraComponent: ArchipelagoCamera,
};
```

## To swap the environment

1. Build/export new assets (`.glb`) into `public/models/` (reuse the single palette atlas, or add one).
2. Create `src/scene/<NewScene>.tsx` — render inside `<Canvas>`, own its lights/models/sky/fog, drive entrances with `Reveal3D` + `revealStore`, add `<Effects/>`, and call `camera.lookAt(target)`.
3. (Optional) a `<new>Layout.ts` for placements + a `CAMERA` const (mirror coordinates from a Blender preview scene; Blender→three is `(x, z, -y)`, rotationY = Blender rotationZ).
4. In `src/scene/environment.ts`, import the new Scene + camera and set `activeEnvironment`.
5. Done. `SceneCanvas`, `SceneBackdrop`, all pages, content, UI, and providers stay untouched.

## Staged export + lazy reveal (the standard asset pipeline)

Do NOT export a world as one monolithic glb. Export **one glb per reveal stage** so
the browser lazy-loads each group over the network and animates it in on its own —
matching the harbour/`UVI_Preview` behaviour (assets appear one by one).

**Blender → web export (per stage):**
1. Bucket every object into reveal stages (by parent-empty / collection, NOT by name —
   pack object names are generic like `Cylinder.031`). Archipelago stages:
   `islands → peaks → structures → flora → dock`.
2. Export each bucket to `public/models/<world>/<stage>.glb` via a **temp scene**:
   create `bpy.data.scenes.new(...)`, link only that bucket's objects, set it active,
   then `export_scene.gltf(use_active_scene=True, use_selection=False, export_apply=True,
   export_yup=True, ...)`. Pitfalls learned the hard way:
   - `use_selection=True` leaks objects stuck-selected in excluded collections — avoid it.
   - default `use_active_scene=False` dumps ALL scenes into every file — always pass `True`.
   - keep transforms as node TRS (only `export_apply` = apply *modifiers*), so each group
     mounts at the origin and the pieces line up into the full world.

**Web side (lazy + staged):**
- `archipelago/layout.ts` lists `ARCH_MODELS` (one url per stage) + `preload`.
- `ArchipelagoScene` wraps each group in `Reveal3D` (mode `"rise"` = slides up from the
  sea) driven by `revealStore` stage timers. Flora uses `StaggeredGroup`, which scales in
  each top-level child one by one (per-index delay) for the "trees pop in" effect.
- Reduced motion → `revealAll()` (no animation).

## Never changes when swapping
`app/`, `features/`, `content/`, `shared/`, `styles/`, the providers, and the engine files above. Only the environment module + `activeEnvironment` line.

# Project State & Resume (keep current — read this first on a new chat)

Next.js 15 + R3F site for **UV Interactives**. Active 3D world = **ArchipelagoScene**
(persistent fixed canvas behind whole site). Dev: `npm run dev` (localhost:3000).

## Done
- 3D archipelago built in Blender (`UVI_Harbour.blend`, scene `UVI_World`), exported as
  5 stage glbs in `public/models/archipelago/` (islands, peaks, structures, flora, dock).
- Web env: lazy staged reveal, slow orbit camera (`ArchipelagoCamera`), ocean shader.
- **Dusk/Dawn/Auto themes** (`scene/theme/`): `themeStore` (zustand), `grade.ts` (all colours,
  single source), `SkyDome` (gradient sky + sun/moon + stars), `ThemeSync` (localStorage +
  `data-theme` on <html>), `GradedAtmosphere` lerps lights/fog/exposure. Toggle in NavBar.
  Three states: dusk 🌙 → dawn ☀️ → auto 🖥️. Auto follows `prefers-color-scheme` via
  `MediaQueryList`. 420ms CSS tween on bg/color/border/shadow during transitions (`.theme-transitioning`
  class added/removed). Dusk bloom OFF, Dawn bloom ON (`Effects.tsx`, reads `s.resolved`).
- Perf pass → ~60fps (was 10-15). See "Performance" below.
- Debug HUD (`scene/debug/`, top-right): FPS/draws/tris/geo/tex/programs. On in dev or `?debug`.
- Pages: Home (3D hero), Dev Lab, Games, Contact — all built, content in `content/data/`.
- Contact form (`features/contact/ContactForm.tsx`): EmailJS REST, keys in `.env.local`
  (`NEXT_PUBLIC_EMAILJS_*`, copied from old `uvi-website-3d`).
- About page + river were intentionally DROPPED.
- **AI backend (Gemini) — DONE.** One server route `app/api/leo/route.ts` (`runtime='nodejs'`)
  proxies Gemini `gemini-2.5-flash-lite`; key is server-side only (`GEMINI_API_KEY` in
  `.env.local`, blank in `.env.example`). One route, three `task`s:
  - `chat` — client sends `{task,input,system,history}` (system = `chatbot.systemPrompt`,
    last 10 msgs as history → mapped to Gemini `role:user|model`).
  - `polish` / `forge` — server owns the prompt; client sends just `{task,input}`.
  - Validation at the boundary: bad task→400, empty input→400, >4000 chars→413.
  - **Offline fallback:** no key OR upstream error → HTTP 200 `{text, offline:true}`
    (chat→Contact-page nudge, forge→"cooling down", polish→`''` so caller keeps original).
    Never throws to the client. Pure decision logic has a node smoke test (7/7) — re-run
    via the snippet in git history if route logic changes.
- **Leo chatbot — DONE.** `features/leo/Leo.tsx` (client), mounted GLOBALLY in
  `app/providers.tsx` (so it's on every page). Floating 🦁 launcher + chat window
  (framer-motion). Idle teaser bubble cycles `chatbot.facts` (90s), hidden on `/lab` + `/games`
  and when open. Reply keyword→route chips (inlined `PAGE_LINKS`/`extractLinks`). Listens for
  `window` event `leo:open` so the future 3D LeoOrb can open it. Reads persona by importing
  `chatbot` from `content/data/chatbot.ts` directly (static, no repository call). Uses
  `themeStore` for dusk/dawn skin (reads `s.resolved`), `next/navigation` for routing.
- **Idea Forge — DONE.** `features/devlab/IdeaForge.tsx` (client), embedded in `DevLabView`
  (server component renders the client island). Calls `/api/leo` `forge` task; renders the
  TITLE/GENRE/PITCH/MECHANIC/TWIST block as `<pre>`.
- **Contact "Polish with AI" — DONE.** Button on the message field in `ContactForm.tsx` →
  `/api/leo` `polish` task; replaces the textarea with the rewrite (keeps original if offline).

## Feature work completed (session 2+)
- **Vercel Analytics** — `@vercel/analytics/next` in `app/layout.tsx`. (T1)
- **Home page sections** — StatsSection, BuildPicker (3-tab platform picker), GamesSection preview,
  OpenSourceBanner, ForgeTeaser, PlatformStrip all built in `features/home/`. (T5–T9)
- **Content data files** — `content/data/home.ts` (stats, platforms, forgePosts),
  `content/data/services.ts` (4 services), `content/data/teaching.ts` (packages + coming-soon UEFN). (T14)
- **GamesPage tabs + timeline** — `GamesView` is now a client component with "UV Originals" /
  "Proud Partners" tabs, vertical timeline layout, TeaserCard (redacted title ████), PartnerCard. (T4)
- **GameDetailPanel** — spring modal with backdrop blur, YouTube embed, screenshot strip,
  store links, ←→ Esc keyboard nav, slide animation between games. (T3)
- **DevLab UI** — intro banner + GitHub CTA, AnimatePresence tab bar, PackageCard with
  active/coming-soon variants (`features/devlab/DevLabTabs.tsx` + `DevLabView.tsx`). (T15)
- **404 polish** — ghost "404", gold eyebrow, two nav CTAs (`app/not-found.tsx`). (T16)
- **Visual atoms** — `shared/ui/TiltWrapper.tsx` (3D tilt, DOM only, zero re-renders),
  `shared/ui/StatusBadge.tsx` (live/in-development/coming-soon), `shared/ui/ParticleField.tsx`
  (3-layer depth canvas, cursor parallax, publishes `--px`/`--py` CSS vars, screen blend). (T12)
- **Hooks** — `shared/hooks/useIdle.ts`, `shared/hooks/useMagnetic.ts` (NavBar links),
  `shared/hooks/useCountUp.ts` (IntersectionObserver + ease-out-quart, wired to StatsSection). (T13)
- **Game model extended** — added `role`, `partnerName`, `trailerYoutubeId`, `screenshots`,
  `playableUrl` optional fields to `content/models/index.ts`.
- **ParticleField mounted globally** in `app/providers.tsx` alongside Leo.
- **Architecture fixes** — 14 issues (3 critical + 11 warnings) all resolved. (T17)
- **Typography, frost panels, micro-interactions, page transitions** — T18–T21 all done.
- **Dawn theme full parity** — T22 done. Mobile 3D fallback + touch + dvh — T23 done.
- **NarrativeCamera** — killed auto-spin, added mouse parallax (T24), scroll-driven zoom (T25). (T24–T25)
- **Landmarks + LeoOrb** — mounted in ArchipelagoScene, LeoOrb fires `leo:open` event. (T26)
- **GradedAtmosphere rewrite** — fixed broken lighting: key light was using `bodyDir` (sun/moon
  horizon position) instead of `key.dir`; fill light was missing entirely. Now all three lights
  (key/fill/rim) lerp correctly to their own dir vectors from `grade.ts`.
- **Ocean dawn fog** — ArchipelagoScene now passes `fogColor={g.fog.color}`, `fogNear`, `fogFar`
  to `<Ocean>`. Previously defaulted to hardcoded dusk purple `#222a52` in both themes.
- **LighthouseBeam restored** — was accidentally dropped in a prior revert; re-added to
  ArchipelagoScene render tree. File `src/scene/LighthouseBeam.tsx` gates on `ARCH_STAGE.DOCK`.
- **"Explore in 3D" button restored** — was commented out in `HomeView.tsx`; re-enabled.
- **BottlePulse CTA** — `src/scene/BottlePulse.tsx`: clones `Bottle_New` from dock GLB using
  `src.clone(false)` (preserves baked position+quaternion+scale), swaps to `MeshStandardMaterial`
  with pulsing `emissiveIntensity` (0.6→2.5 sine). Scaled 1.08× + opacity 0.55 to avoid
  z-fighting with the original mesh. PointLight co-located for environmental spillover.
- **Shore foam (rewritten)** — `Ocean.tsx` uses a **1024×1024 top-down orthographic prepass** (not screen-space) so foam is world-anchored and camera-angle-independent. `prepassCam` is a separate `OrthographicCamera` covering the ocean plane; `LighthouseBeam` mesh is on **Three.js layer 2** and `prepassCam` only sees layer 0 — prevents the rotating triangle artifact. Fragment shader samples the terrain map via world XZ UV (not `gl_FragCoord`), 9-tap Gaussian blur (`bs=0.012`) for soft edges, pulse-animated band (`sin(time+pos)`) so foam breathes. Key gotchas: `enc < 0.001` = sky pixel = no foam; beam mesh on layer 2 requires `camera.layers.enable(2)` in `LighthouseBeam.tsx` so the main camera can still see it.
- **Boat buoyancy** — `src/scene/BoatBuoyancy2.tsx`: regex traverse (`BOAT_RE = /DG_Boat_Catamaran/`) to dodge Three.js name sanitization bug (`DG_Boat_Catamaran.001` → `DG_Boat_Catamaran001`). `HULL_LIFT=0.18`, `E=1.5`, `TILT=0.45`. Two-group JSX (outer stable world pos, inner per-frame Y+pitch+roll). Dock `<ArchModel>` uses `skip={(o) => BOAT_RE.test(o.name)}`. Imported by ArchipelagoScene.
- **Camera zoom system** — `src/scene/cameraStore.ts` (Zustand): `{ routeTarget: string|null, setRouteTarget, clearRouteTarget }`. `ROUTE_CAMERAS` added to `layout.ts` — per-route `{position, lookAt}` for `/games` (Docks `[15,1,13]`), `/lab` (Lighthouse `[29.5,7,-3]`), `/contact` (Bottle `[-11,0,13]`). Estimates — tune with `?cam&debug`. `NarrativeCamera.tsx` reads `routeTarget`: lerps to `ROUTE_CAMERAS[target]` at `LERP_ROUTE=0.03` (cinematic); null = heroProgress scroll zoom at `LERP_HOME=0.1`. Both position AND lookAt lerp.
- **Nav wired to camera** — `NavBar.tsx` + `LandmarkOverlay.tsx` both call `cameraStore.setRouteTarget(route)` on click. NavBar `useEffect` clears on `pathname==='/'`, sets on inner page arrival. LandmarkOverlay now uses `useRouter()` directly (removed Zustand bridge — it's not inside R3F canvas).
- **RevealGuard** — `providers.tsx`: watches `pathname`, calls `revealAll()` immediately when not on `/`. `reset()` removed from ArchipelagoScene cleanup (only `clearTimeout` now). Prevents strict-mode double-invoke from replaying island-rise on inner pages.
- **PageTransition** — `mode="wait"` → `mode="popLayout"`, `280ms` → `150ms`. New page appears without waiting for old page to fully exit.
- **Dawn frosted glass** — replaced claymorphism with warm frosted glass. `globals.css`:
  `rgba(242,235,218,0.65)` bg + `blur(22px) saturate(1.5)` + gold border + radial gradient overlays.
  Much more readable over the 3D than the "bleached" clay look.
- **Pearl token flip** — `html[data-theme='dawn']` sets `--c-pearl: 41 36 63` (dark ink) so all
  `text-pearl/X` Tailwind classes become dark-on-cream readable without touching any component.
- **Landmark placards theme-aware** — `LandmarkOverlay.tsx` reads `s.resolved` from themeStore,
  applies cream glass in dawn and dark glass in dusk via conditional inline styles.
- **3-state theme toggle** — dusk 🌙 → dawn ☀️ → auto 🖥️. Icon represents CURRENT state (not next).
  `ThemeSync.tsx` handles auto via `MediaQueryList` listener on `prefers-color-scheme`.
- **420ms theme tween** — `.theme-transitioning` CSS class added before switch, removed after 450ms.
  Transitions only active during switch (perf optimization vs always-on `*` transitions).
- **Loading screen SSR fix** — `LoadingScreen` was `dynamic({ ssr: false })` causing a flash: browser received hero HTML, JS mounted the overlay late, content flashed then hid. Fix: direct import (no dynamic), `visible: true` initial state renders on server, `useReducedMotion` moved entirely into `useEffect` to avoid hydration mismatch. No more flash.
- **Landmark placards hidden on mobile** — `LandmarkOverlay.tsx` returns `null` when `vw < 768`. Both themes. The `useViewport` hook already tracked `vw`; one early-return line.
- **Vercel Speed Insights** — `@vercel/speed-insights/next` `<SpeedInsights />` added to `app/layout.tsx` alongside `<Analytics />`.

## Still TODO
- ~~T2 Sanity CMS~~ — **CANCELLED** (2026-07-11): solo dev author, git MDX won. See ROADMAP.md.
- Review + test the two draft tutorials in Unity, then flip `draft: false` to publish.
- Optional: run `npm run build` on Windows to confirm prod bundle (sandbox SWC missing).

## AI / env note
- `GEMINI_API_KEY` is **server-side only** — never prefix `NEXT_PUBLIC`. Reused from old
  `uvi-website-3d` (`VITE_GEMINI_API_KEY`). With the key blank the whole AI surface still works,
  just returns the offline fallbacks — safe to ship without a key.
- To swap AI provider: change `MODEL` + `callGemini` in `app/api/leo/route.ts` only; the three
  client callers (Leo, IdeaForge, ContactForm) are provider-agnostic (`fetch('/api/leo', …)`).

## Performance (root causes + fixes — don't regress these)
- Bottleneck was draw calls (1420!) + fill-rate, NOT triangles.
- `scene/archipelago/merge.ts`: `mergeByMaterial` (merge static groups by material → ~110
  draws) + `cheapMaterial`/`cheapenMaterials` (MeshStandard → **MeshLambert**, cheap lighting).
  ArchModel merges; flora uses `cheapenMaterials` (kept separate for per-tree stagger).
- Ocean fragment: NO per-pixel fbm (foam from wave height only). Vertex fbm kept.
- `Effects.tsx`: multisampling 0 (no MSAA), bloom dawn-only.
- DPR capped ([1,1.5] high). Quality tier read via `scene/quality/qualityStore` (zustand) —
  React context does NOT cross the R3F canvas, so use the store inside the canvas, not `useQuality`.

## Readability / theming gotchas (IMPORTANT)
- Inner pages (Dev Lab/Games/Contact) + Footer use the **`.frost-panel`** class
  (`globals.css`): frosted dark panel over the 3D so text is readable. Home hero has no
  frost (full 3D + scrims).
- **Light/Dark UI flip** is done with scoped CSS in `globals.css` under
  `html[data-theme='dawn'] .frost-panel` / `html[data-theme='dawn'] header.fixed` (literal colours,
  works without a dev restart). Dusk = default dark skin; Dawn = light cream skin + dark text.
  If adding new inner-page UI, give it `.frost-panel` (or it won't theme).
- **NavBar selector MUST be `header.fixed`** — `html[data-theme='dawn'] header` matches ALL
  `<header>` HTML elements including `SectionHeader`'s internal `<header>` tag, causing white
  patches on section titles. Always scope to `header.fixed`.
- Brand colours in `globals.css` are RGB-channel triplets and Tailwind colours use
  `rgb(var(--x) / <alpha-value>)` so opacity utilities (`bg-violet-night/85`, `text-pearl/70`)
  work. **Tailwind config + env-var changes need a `npm run dev` restart** to take effect.
  NavBar uses literal `bg-[rgba(22,11,50,0.72)]` to avoid depending on that.

## Theme system architecture (IMPORTANT — `themeStore.ts`)

```ts
type ThemeName = 'dusk' | 'dawn' | 'auto';
// theme  = what user selected (can be 'auto')
// resolved = always 'dusk' | 'dawn' — safe for 3D grade lookups
```

**ALL 3D scene files must use `s.resolved`, never `s.theme`.** `THEME_GRADE['auto']` is
undefined — using `s.theme` in a scene file crashes with "cannot read property of undefined".
Affected files: `ArchipelagoScene.tsx`, `Effects.tsx`, `LighthouseBeam.tsx`, `SkyDome.tsx`,
`Leo.tsx` (anywhere that does `THEME_GRADE[s.theme]` or `s.theme === 'dawn'` in a 3D context).

**Zustand infinite loop trap:** `ThemeSync.tsx` subscribes to store changes to apply theme to DOM.
If `applyResolved()` calls `setResolved()` unconditionally, and the subscriber fires on `resolved`
changes, you get infinite recursion. Two guards required:
1. `if (useTheme.getState().resolved !== resolved) setResolved(resolved)` — equality check before write.
2. `useTheme.subscribe((s, prev) => { if (s.theme !== prev.theme) applyTheme(s.theme); })` — subscribe
   only to `theme` changes, not `resolved`, to avoid feedback loop.

**Theme icon mapping:** icons represent CURRENT state, not next state.
`{ dusk: <Moon />, dawn: <Sun />, auto: <Monitor /> }` — if you see it wrong, it was
previously inverted (`{ dusk: <Sun />, dawn: <Monitor />, auto: <Moon /> }`).

## Sandbox/file note (for the agent)
The Linux sandbox has several known failure modes — read this before touching files:

**File write failures (most common):** The `Edit` tool writes to a sandbox cache that does NOT
always reach the actual mounted disk. After any `Edit`, run `git diff <file>` in bash to confirm
the change is on disk. If git shows no diff, the write was lost — use bash heredoc instead:
`cat > /sessions/…/mnt/uv-i/src/... << 'EOF' … EOF`. This is the reliable write path.

**Never trust the Edit tool on this mount, at ANY file size** — the ">~390 lines"
threshold below was a false comfort: 2026-07-13 confirmed silent truncation on files
of 60, 76, and 216 lines too (`layout.tsx`, `teaching.ts`, `mdx-components.tsx`), and
on THIS FILE ITSELF mid-edit (606 lines, cut off mid-sentence in the middle of the
document, not even at the tail). There is no safe size — assume every Edit tool call
is unverified until proven otherwise. After EVERY Edit tool call to a repo file, run
`git diff <file>` AND `grep -c '' <file>` (line count) — if the diff looks larger than
your intended change, or the line count doesn't match your expectation, the write was
corrupted; rebuild from `git show HEAD:<path>` and reapply via a single Python script
or bash heredoc instead. Prefer those two paths outright for anything beyond a true
single-line change; use `sed -i` only for genuine one-line swaps.

**Targeted string replacement without full rewrite:** For a single-line change in a large file,
use `sed -i 's/old/new/' file` in bash — faster and safer than a full heredoc rewrite.
Verify with `grep 'new pattern' file` after.

**File truncation from Python string replacement:** If using Python to replace a function block,
always verify `wc -l file` before and after. A botched replace that leaves an unclosed JSX tag
(`</u` at EOF) will silently break the whole file. Restore with `git show HEAD:path > /tmp/base`
then re-apply only the targeted change.

**Null-byte corruption:** Sandbox can embed null bytes in source files (grep reports "binary
file matches"). Strip with: `tr -d '\000' < file > /tmp/clean && cp /tmp/clean file`.
⚠️ NEVER run `tr -d '\000'` on `.glb` files — GLBs are binary and null bytes are data.
Restore corrupted GLBs with: `git checkout HEAD -- public/models/archipelago/<file>.glb`.

**Restoring files from git:** `git checkout HEAD -- <file>` restores the last committed version
but destroys any uncommitted changes. Commit frequently after each meaningful batch.
⚠️ 2026-07-13: `git checkout HEAD --` FAILED here with `error: unable to unlink old '<file>':
Operation not permitted` — this mount blocks unlink/rename on existing tracked files, not just
the cowork outputs scratch folder. When checkout fails like this, get the original via
`git show HEAD:<path> > /tmp/orig` (read-only, no unlink needed) then overwrite the real path
with `cat /tmp/orig > <path>` (a write/truncate, not a rename) — that always works.

**The cowork outputs/scratch folder has its own quirks:** the `Write` tool can only write to
files that already sit in an already-connected directory — it errors "outside this session's
connected folders" the instant you target a new subfolder that doesn't exist yet (even though
it will happily overwrite/create sibling files at the root). Bash `mkdir -p`/`cp` in that same
folder works fine once the sandbox VM is actually up. Deleting/renaming existing files there
(`rm`, `mv`, zip's temp-then-rename) can fail with the same "Operation not permitted" as above —
build/zip in `/tmp` instead and `cp` the finished artifact into outputs; never rely on deleting
stray files there afterward (harmless clutter, just tell the user to ignore them).

**Sandbox VM occasionally fails to start entirely** (`mcp__workspace__bash` returns "VM service
not running. The service failed to start.") for extended stretches, not just the usual few-second
boot delay. Keep retrying plain no-op commands (`echo test`) every so often — it does recover.
While down, `Write`/`Read`/`Edit` (the file-tool path) may still work for the outputs root even
though bash doesn't; that's the fallback, not a permanent workaround.

**Bash heredoc bodies do NOT process backslash escapes, even for quote-escaping tricks that work
outside a heredoc.** Writing `ruin'\''s` inside a `cat > file << 'EOF' ... EOF` block (the classic
bash trick for embedding a literal `'` inside a single-quoted *shell argument*) does NOT apply
inside a heredoc body — those four characters (`'`, `\`, `'`, `'`) get written to the file
verbatim. This silently broke YAML frontmatter twice (2026-07-13, Ember Hollow ch1/ch4
`description:` fields) with `YAMLException: can not read a block mapping entry; a multiline key
may not be an implicit key`. If an MDX frontmatter string needs an apostrophe, write YAML's own
escape directly in the heredoc body — a literal doubled `''` — never the bash `'\''` idiom. After
writing any new frontmatter, sanity-check it with Node + gray-matter (the same lib the site uses),
not just a null-byte/tail check — null bytes and truncation don't catch bad YAML.

**Cloning a private GitHub repo from the sandbox fails as a generic-looking `404`, not `401`/`403`**
(GitHub hides private-repo existence from unauthenticated requests) — `git clone`/`curl` both just
report "not found". If a repo the user just created won't clone, ask whether it's still private
before assuming a typo'd URL. Also: `raw.githubusercontent.com` and `api.github.com` are BLOCKED by
the sandbox's network allowlist even when plain `github.com` (web pages, `git clone` over https)
works fine — don't reach for the raw/API endpoints as a workaround for anything, they will silently
fail (empty curl output, exit 56) or return a proxy 403.

**Live UI inspection:** Claude-in-Chrome at localhost:3000. The orange control border/cursor
are the Chrome extension UI, NOT site bugs.

## 3D scene gotchas (learned the hard way)

**`grade.ts` — `bodyDir` vs light dirs:** `bodyDir` is the sun/moon disc position in `SkyDome`
(near horizon, e.g. `[40,12,-100]`). Do NOT use it for directional lights. Use `key.dir`,
`fill.dir`, `rim.dir` instead — these are separate steep-angle positions that actually illuminate
rooftops and walls.

**`GradedAtmosphere`:** Three directional lights (key/fill/rim). All lerp toward their respective
`dir` vectors from `grade.ts` each frame. JSX must render all three refs:
`<directionalLight ref={key} position={d.key.dir} />` etc (using dusk defaults as initial mount).

**Ocean fog:** Must pass `fogColor={g.fog.color} fogNear={g.fog.near} fogFar={g.fog.far}` to
`<Ocean>` in ArchipelagoScene. Without this, Ocean uses its own hardcoded dusk purple fallback
in both themes — the horizon won't blend with dawn sky.

**Glow overlays on GLB meshes:** Use `src.clone(false)` (shallow clone) — it preserves the
node's baked position + quaternion + scale from the GLTF scene graph. Do NOT try to re-apply
position/rotation manually. To avoid z-fighting: scale the clone 1.05–1.10× and set opacity
0.4–0.6 with `transparent: true`. Use `MeshStandardMaterial` (not `MeshLambertMaterial`) for
emissive pulsing via `emissiveIntensity` in `useFrame`.

**GLB node parsing (Node.js):** To find a named node's world position/quaternion/scale in a
GLB without running Three.js: `buf.readUInt32LE(12)` = JSON chunk length,
`buf.slice(20, 20+jsonLen)` = the GLTF JSON. Parse and walk `nodes` array by name.

**Ocean prepass + Three.js layers:** The worldY prepass must use a dedicated `OrthographicCamera` (not the main camera) or foam maps to screen-space and creates square/triangular artifacts that track camera movement. Any rotating/non-terrain mesh (e.g. `LighthouseBeam`) captured in the prepass appears as a rotating foam shape. Fix: `mesh.layers.set(2)` on the offending mesh + `prepassCam.layers.disableAll(); prepassCam.layers.enable(0)`. Then add `camera.layers.enable(2)` in that component so the main render camera can still see it. Default camera mask = layer 0 only — `layers.set(2)` makes a mesh invisible to the main camera unless you explicitly enable layer 2 on it.

# Session 3+ — Learn engine, Dev Lab merge, fixed chrome (2026-07-11)

**Strategy lives in `ROADMAP.md` (repo root) — read it alongside this file.** Key decisions:
site = one-person studio ("studio of one", never fake-corporate "we"); content = MDX in git
(Sanity cancelled); Guess In 10 credit line (owner, 2026-12-28): "built by Bhuvanesh and team at Hornbillfx", owned by Skillmatics;
QA gate: no tutorial ships unless empty Unity project → playable game using only the tutorial.

## Learn/tutorial engine (DONE)
- **Content:** `src/content/learn/<topic>/<slug>.mdx`. Frontmatter: `title, description,
  series, part (0 = setup chapter), level, unityVersion, packageRepo, updated, draft`.
  `draft: true` → visible in dev, hidden in prod builds. Topics registry `TOPICS` in
  `src/features/learn/learn.ts` (unity/csharp/uefn/verse; future subjects = add key + folder).
- **Engine:** `src/features/learn/learn.ts` — fs + gray-matter at build time, `server-only`.
  `getPostsByTopic`, `getAllPosts`, `getPost`, `getSeriesNav` (prev/next by `part`).
- **Routes:** `/lab/[topic]/[slug]` article (MDXRemote RSC + rehype-slug + rehype-pretty-code
  `github-dark-dimmed`), `/lab/[topic]` listing. `generateStaticParams` + `dynamicParams=false`.
- **Clubbed with packages:** `app/lab/page.tsx` builds `tutorialsByRepo()` — matches tutorial
  series to packages **by exact `packageRepo` frontmatter == `pkg.githubUrl`** → PackageCard
  shows "Start the tutorial — N chapters" CTA (DevLabTabs). Separate LearnSection was
  built then DELETED — packages and tutorials are one card now. IdeaForge moved below tabs (`mt-20`).
- **3D gate:** `SceneBackdrop.tsx` returns `null` when `pathname.startsWith('/lab/')`
  (deeper than /lab = reading page = flat + no WebGL). `/lab` itself keeps the 3D.
- **Prose theming:** `.learn-prose` in globals.css overrides `--tw-prose-*` with
  `rgb(var(--c-pearl)/…)` + gold → auto dusk/dawn flip. Code blocks stay dark in both themes.
- **Deps added** (npm install MUST run on Windows, never in sandbox — clobbers win32 SWC):
  next-mdx-remote, gray-matter, rehype-pretty-code, rehype-slug, shiki, server-only,
  @tailwindcss/typography (+ plugin in tailwind.config.ts).
- **Tutorials:** `unity/coin-rush-00-setup.mdx`, `csharp/oop-pillars-00-setup.mdx` — both
  `draft: true`, written from real repo READMEs, UNTESTED in Unity. Learning path:
  Coin Rush → OOP Pillars (aka "Screen Shift" — naming mismatch pending user decision).
  Repo bug reported to user: oop-pillars README install URL has `[your-org]` placeholder.

## Site chrome (DONE)
- **NavBar frosted:** `bg-[rgba(22,11,50,0.55)] backdrop-blur-xl backdrop-saturate-150`;
  dawn override in globals.css at 0.65 alpha.
- **Footer = slim fixed status bar:** `h-12`, `frost-panel !fixed inset-x-0 bottom-0 z-[60]`,
  single row. `main` has `pb-12` clearance (= footer height exactly). Leo launcher/teaser/window
  all shifted +40px up (`bottom-16` / `bottom-[9.5rem]` / `bottom-[8.5rem]`) to clear it.
- **Typography scale (uniform):** page/section titles `text-3xl sm:text-4xl font-bold`;
  eyebrows `text-xs uppercase tracking-widest text-gold`; body `text-pearl/65`.
  Home hero intentionally bigger (display type). Don't reintroduce `font-black` page titles.

## New gotchas (hard-won)
- **`.frost-panel` sets `position: relative`** and loads after Tailwind utilities → it BEATS
  the `fixed` class. Any positioned frost element needs `!fixed` (or wrapper). Bit us on Footer.
- **Sandbox corruption modes confirmed this session:** package.json truncated mid-write;
  NavBar.tsx null-byte corrupted (fix: `git checkout HEAD --` when net change is zero);
  sitemap.ts trailing nulls (`tr -d '\000'`); DevLabView/SceneBackdrop truncated (heredoc rewrite).
  ALWAYS null-check + tail-check every written file: python `b'\x00' in bytes` — plain
  `grep -qP '\x00'` MISSES them.
- **`.git/index` can corrupt too** ("bad signature 0x00000000"). Fix: `rm .git/index && git reset`.
  If rm says "Operation not permitted", call the cowork `allow_cowork_file_delete` tool first —
  it unlocks deletion for the whole mounted folder (also required for deleting any repo file).
- **Never `git reset --hard` to clean up** — tracked-file edits from other sessions die.
  Surgical `git checkout HEAD -- <paths>` only.
- **`tsconfig` includes `.next/types`** — stale/corrupt build cache breaks `tsc --noEmit`;
  `rm -rf .next` is safe (regenerates).
- **SectionHeader props are `eyebrow/title/subtitle`** (not `description`).

## Session 4 additions (2026-07-11, progress tracking)
- **Tutorial progress system:** `src/features/learn/progress.ts` (zustand persist,
  key `uvi_learn_progress`, "visited = completed") + `ChapterRail.tsx` (left index rail
  xl+, inline bar below xl). CTAs on DevLab cards + home Forge cards are progress-aware
  via `useSeriesCta` (Start → Continue — Chapter X → Completed). SSR-safe via `useMounted`.
- **`backdrop-filter` creates a containing block for `position: fixed` descendants** —
  anything `fixed` inside `.frost-panel` scrolls with the page. Fix: `createPortal(..., document.body)`
  (ChapterRail) or put the fixed element outside frost ancestors. Same trap as transform/filter.
- **Zustand selector must not fabricate values:** `useStore((s) => s.x ?? [])` returns a
  fresh `[]` each read → React "getSnapshot should be cached" infinite-loop warning.
  Select the raw value, apply the fallback outside with a module-level constant.
- Home order now: Hero → Stats ("Studio of one. Real impact.") → ForgeTeaser (live
  tutorials) → GamesSection → Services → OpenSourceBanner → BuildPicker.
- PUBLISHED (2026-07-11): Coin Rush ch0–9 + OOP Pillars ch0–4, all `draft: false`.
  Coin Rush chapter map: 0 setup, 1 variables, 2 ScriptableObjects, 3 interfaces,
  4 events, 5 collections, 6 casting, 7 enums, 8 coroutines, 9 singleton+finale.
  Owner approved publish before Unity run-through — QA pass still owed.

## Session 4 (cont.) — home polish + hero click bug (2026-07-11)
- **Hero CTA buttons:** both `variant="ghost"` (equal weight, deliberate — dual audience).
  They link to /lab and /games via `Button href`.
- **LandmarkOverlay click-shield bug (major):** its scroll handler did
  `style.pointerEvents = ''` near scroll-top, which ERASES React's inline
  `pointer-events: none` → invisible fixed inset-0 z-50 div swallowed all hero clicks.
  Fix: wrapper keeps `pointer-events: none` always; fade-on-scroll now toggles
  `visibility` (also correctly disables placard hit-testing when hidden).
  Lesson: `el.style.x = ''` clears the whole inline property, including what React set.
- **Home game cards → /games:** overlay-link pattern (absolute inset-0 z-[1] Link inside
  relative card; attribution <a> gets z-[2]) — avoids nested-anchor invalid HTML.
  Partner cards deep-link `/games?tab=partners`.
- **Games tab deep link:** GamesView reads `?tab=partners` via `window.location` in a
  `useEffect` (NOT `useSearchParams` — that hook forces a Suspense boundary on static pages).
- **GamesSection header honesty:** "Games we've shipped." → "Games we build & maintain."
  + live-ops subtitle. Never imply authorship of GuessIn10 anywhere.
- **DevLabTabs/DevLabView + learn.ts corruption count:** DevLabView truncated 3× total,
  learn.ts 1× — ALWAYS rewrite these via bash heredoc, never the Edit tool.
- Possible future: `?game=<id>` deep link to auto-open GameDetailPanel (same pattern).

## Future package workflow (2026-07-11)
Two-skill pipeline, one session, no re-explaining:
1. `unity-teaching-package` (upgraded .skill installed by user) → builds the package
   repo: scripts, bootstrapper (complete environment), README family incl. Chapter 0.
2. `package-to-tutorial` (new .skill, delivered 2026-07-11) → give it the GitHub URL:
   clones, reads real scripts, proposes a chapter map, writes MDX series into
   `src/content/learn/<topic>/`, ensures teaching.ts githubUrl matches packageRepo.
   Chapters land `draft: true`; owner reviews + QA-gates + flips.
The skills encode the frontmatter contract, chapter voice, sandbox write rules, and
the exact-URL matching — a new chat with this folder connected + both skills = full flow.

## next-mdx-remote v6 (2026-07-11, deploy fix)
- Bumped ^5 → ^6 (Vercel flagged v5 security advisory). v6 BLOCKS JS expressions in
  MDX by default (`blockJS`/`blockDangerousJS: true`). Our chapters are pure markdown —
  unaffected. If a future chapter needs JSX/`{expressions}`, pass `blockJS: false` in
  mdxOptions consciously. NOTE: hashicorp archived the repo (Apr 2026) — v6 is the final
  version; if it ever breaks with a Next upgrade, migrate to `@next/mdx` or `mdx-bundler`.

# CURRENT STATUS (2026-07-11, end of session — read this block first when resuming)

## Where the project stands
- Phases 2, 3, 4 of ROADMAP.md: DONE. Phase 1 (case studies) and 5 (playable WebGL) open.
- 15 tutorial chapters PUBLISHED (`draft: false`): Coin Rush ch0–9 (unity), OOP Pillars
  ch0–4 (csharp). All grounded in the real repo scripts (cloned + read, never invented).
- Site features live: progress tracking + chapter rail, package↔tutorial clubbed cards,
  home Forge shortcuts (progress-aware), frosted NavBar, slim !fixed footer, games tab
  deep-link (?tab=partners), uniform type scale, hero equal-weight ghost CTAs.
- Deploys on Vercel. next-mdx-remote bumped ^6 (v5 security advisory) — pure-markdown
  chapters unaffected; repo is archived upstream, migration path = @next/mdx if ever needed.

## Deliverables handed to owner (in outputs / repo)
- `unity-teaching-package.skill` — upgraded skill (complete-environment bootstrapper rule,
  README Chapter 0 mandate, URL contract, placeholder ban, QA-gate final check).
- `package-to-tutorial.skill` — NEW skill: GitHub repo URL → approved chapter map →
  MDX series wired into site. Encodes frontmatter contract + chapter voice + sandbox rules.
- `phase4-retrofit/` (in this repo) — commit-ready READMEs for both package repos
  (Chapter 0 sections, tutorial cross-links, oop-pillars `[your-org]` 404 URL fixed).

## Pending OWNER actions (the session's open loop)
1. `npm install` on Windows (picks up next-mdx-remote ^6 and earlier MDX deps), then
   `npm run dev` spot-check + `npm run build` before deploy.
2. Install both .skill files (Save-skill button / Settings > Capabilities).
3. Commit the two retrofit READMEs into their GitHub repos; delete `phase4-retrofit/`.
4. Unity QA pass on both series (chapters published before the run-through — owed).
5. Confirm with Skillmatics that the public listing is contract-safe.
6. Optional: coin-rush menu label fix ("2." runs before "1.") → 1.0.1 tag.

## Key contracts (do not drift)
- Tutorial frontmatter `packageRepo` == `teaching.ts` `githubUrl`, exact string — this
  match drives every package↔tutorial link on the site.
- New chapters ALWAYS land `draft: true`; publishing is the owner's explicit act.
- Identity line: "Game developer who teaches through games" / studio-of-one voice,
  never "we/our team"; GuessIn10 = contract live-ops, never authorship.

## Session 5 — Unity Fundamentals track (2026-07-12)
- User provided C:\Users\hunti\Downloads\Unity6 (mounted): Unity6Guidebook.jsx (10-module
  course, dual student/teacher voice), unity_teaching_guide.jsx (earlier version),
  UnityTeachingProject_Assets.zip (real project: 10 modules, 30 scenes via
  TeachingSceneCreator, 43 annotated scripts).
- **NEW SERIES: unity-fundamentals** (topic unity, 11 chapters ch0–ch10, ALL `draft: true`
  — owner must review + flip). One chapter per module. New format elements: collapsible
  `<details>` "📋 Instructor notes" (his teaching voice — differentiator) + "Interview
  corner" (2 Q&As per chapter from the guidebook's interview banks).
  ⚠️ VERIFY on next dev run: `<details>` renders through next-mdx-remote v6 (blockJS
  default) — if it strips, fallback = blockquote format.
- **teaching.ts**: added unity-fundamentals package entry FIRST in array (category
  "Unity Basics", githubUrl https://github.com/uv-interactives/uvi-learn-unity-fundamentals).
  Repo DOES NOT EXIST YET — user must create it (repo-prep-unity-fundamentals/ has
  README + REPO-SETUP.md). It's a project TEMPLATE repo (copy-into-Assets), NOT a UPM
  package — no package.json, no meta-commit requirement.
- Learning path now: Unity Fundamentals → Coin Rush → OOP Pillars → Ember Hollow (capstone, cross-linked in
  ch10 finale + repo README).
- Pending owner: create+push the GitHub repo, review 11 chapters, flip drafts, delete
  repo-prep folder. Until repo exists, the card 404s on GitHub link (tutorial link works).

## Session 6 — Learn Shell + canonical tutorial format (2026-07-12)
**Design decisions (discussed + locked):** tabs REJECTED for chapters (journeys not
references; SEO/ctrl-F/anchors) → sticky "on this page" TOC instead. Handwritten font
for BODY text rejected (readability/credibility) → hand accents only.

- **Learn Shell** (`/lab/[topic]/[slug]` rewritten): grid `220px | content(max 820) | 180px`.
  No frost-panel (flat themed body). Components in `src/features/learn/`:
  `ShellSidebar.tsx` (sticky chapter list + ticks, absorbs old ChapterRail incl. the
  markDone-on-mount; ChapterRail.tsx DELETED), `PageToc.tsx` (h2 scroll-spy via
  IntersectionObserver; ids mirrored by a local slugify of `## ` lines — must match
  rehype-slug), `teacher.tsx` (useTeacher zustand persist `uvi_teacher_view` +
  TeacherToggle; sets `html[data-teacher]`).
- **Instructor notes:** `<InstructorNotes title?>` component (in `mdx-components.tsx`) —
  chalk-on-slate dusk / marker-on-whiteboard dawn, **Caveat** font (`--font-hand`, added
  in layout.tsx via next/font). Hidden unless `html[data-teacher='1']` (CSS in globals).
  All 11 fundamentals chapters converted from `<details>` to the component.
- **Diagram components** (same file, SERVER-safe, **string props only** — JSX
  expressions are blocked by next-mdx-remote v6 blockJS default; string attrs pass, so
  security defaults stay ON): `EventFanout`, `StateDiagram`, `CycleDiagram`,
  `TreeDiagram`. Item DSL: `Label|sublabel` comma-separated; `note` prop renders in
  the hand font (teacher-marking-the-slide). 7 diagrams inserted: coin-rush ch4+ch7,
  oop ch3+ch4, fundamentals ch1+ch2+ch7. Rule: only when concept has shape, 2–4/series.
- **Notebook checklists:** remark-gfm ADDED (package.json — needs `npm install` on
  Windows!) + wired in article page remarkPlugins. `- [ ]` task lists now render;
  styled as hand-drawn tilted checkboxes with a gold margin rule (globals.css).
- **Canonical chapter format** (one concept, hook→code→counterfactual→diagram?→
  InstructorNotes→try-it→challenge→interview corner→GFM checkpoint→next teaser)
  encoded in `package-to-tutorial-v2.skill` (outputs) — user must REINSTALL over v1.
- VERIFY on next dev run: remark-gfm installed, diagrams render, teacher toggle,
  TOC ids match rehype-slug output, Caveat loads.

## Session 6 (cont.) — sticky shell chrome
- **Shell header**: breadcrumb + TeacherToggle now a `sticky top-20 z-40` frosted bar
  (`.shell-header`, dawn override in globals) directly under the NavBar — toggle
  reachable at any scroll depth. Content Container gets `pt-8`.
- **GOTCHA — grid stretch kills sticky:** grid items stretch to full track height by
  default, so a `sticky` grid item has no room to move and silently never sticks.
  Fix: `self-start` on sticky grid children (ShellSidebar nav + PageToc), sticky
  offsets now `top-36` (NavBar 80px + shell header 48px).

## Session 7 — content reorg + engine hardening (2026-07-12)
- **MDX layout now series-foldered:** `src/content/learn/<topic>/<series>/<file>.mdx`
  (coin-rush/, unity-fundamentals/, oop-pillars/). Engine reads BOTH nested and flat.
  **Slugs are filename-based** — folder moves never change URLs. Skill v2 path updated
  (user must reinstall package-to-tutorial-v2.skill again).
- **learn.ts hardened:** split into CONTENT SOURCE (loadTopic/readPost — only fs code;
  swap for CMS = replace loadTopic only) and DOMAIN (pure queries). Added prod-only
  parse cache (topicCache Map) — builds previously re-read/re-parsed every chapter
  dozens of times (params+nav+sitemap+home+lab). Dev skips cache so MDX edits show live.
- **Architecture stance (owner asked for OOP/SOLID everywhere):** SOLID applied as it
  maps to React — SRP (module boundaries), OCP (MDX/diagram component registries),
  LSP (SceneEnvironment contract), DIP (content repository + loadTopic seam).
  REJECTED: class hierarchies, DI containers, barrel-file churn — anti-patterns here.
  Existing patterns already in place: repository (content/), observer (zustand stores,
  GameEvents-style), strategy (activeEnvironment swap), registry (learnMdxComponents).

## Session 8 — Ember Hollow capstone package + tutorial series (2026-07-13)
- **New teaching package: Ember Hollow** (via `unity-teaching-package` skill) — a
  collapsing-ruin survival explorer teaching all 5 requested modules (7-11) in one
  build: 3D collision/movement + NavMesh AI, Animator Controllers/blend trees +
  particles + Shader Graph dissolve, audio triggers + mixer snapshots, Input System +
  mobile touch + controller haptics, post-processing tied to a collapse timer.
  `SceneBootstrapper.cs` builds the entire playable scene (including scripting
  `AnimatorController`/`BlendTree` assets via `UnityEditor.Animations` and baking the
  NavMesh) from empty project → Play with zero manual scene work. Two DELIBERATE
  manual steps (Audio Mixer w/ snapshots, Dissolve Shader Graph) are the hands-on
  practice for those two modules, not shortcuts — documented with checkpoints in
  README Chapter 0. Pushed by owner to
  `github.com/uv-interactives/uvi-learn-ember-hollow` (had to be flipped from
  private to public before the sandbox could clone it — see network gotcha above).
- **New tutorial series: ember-hollow** (topic `unity`, 11 chapters ch0-ch10, ALL
  `draft: true`). One chapter per module-concept rather than one per module (finer
  granularity, matching the `unity-fundamentals`/`coin-rush` chapter-count norm).
  3 diagrams used (StateDiagram ch2, TreeDiagram ch3, EventFanout ch10) — within the
  2-4/series budget. Cross-links back to `unity-fundamentals`' animation/audio/input
  modules in the finale for students who want the slower build-up.
- **teaching.ts**: added `ember-hollow` entry, category `"Capstone Project"`,
  level `Advanced`, positioned after `oop-pillars` (end of the existing beginner→
  intermediate track, before the not-yet-real UEFN/Verse entries).
- **`EventFanout` diagram component was overflowing on long identifiers** — its box
  widths were hardcoded (130px/124px/140px), fine for coin-rush's short labels
  (`Coin.Raise()`, `GameManager`) but broke on Ember Hollow's fully-qualified
  `CollapseTimer.OnProgressChanged` / `AudioMixerManager.SetIntensity` style labels.
  Fixed in `mdx-components.tsx`: new `textBoxWidth()`/`fitFontSize()` helpers size
  each box off its own label length and shrink font past 20/30 chars; the SVG
  `viewBox` width is now `Math.max(560, computed)` so short-label diagrams
  (coin-rush ch4, oop-pillars ch4) render pixel-identical to before. `StateDiagram`/
  `CycleDiagram`/`TreeDiagram` were NOT touched — same latent risk if ever given a
  long label, not yet hit in practice.
- **`layout.tsx`**: added `suppressHydrationWarning` to `<body>` — unrelated to the
  above, fixes a recurring false-positive hydration warning from the Grammarly
  browser extension injecting `data-new-gr-c-s-check-loaded`/`data-gr-ext-installed`
  attributes before React hydrates. Scoped to one element; doesn't hide real
  hydration bugs elsewhere.
- **This file (`CLAUDE.md`) itself got Edit-tool-truncated mid-edit today** while
  trying to add the gotcha bullets above — see the strengthened warning at the top
  of this section. Recovered via `git show HEAD:CLAUDE.md` + a single Python
  read-modify-write script rather than piecemeal Edit calls.

## Session — Learn shell upgrades, Epic-docs parity (2026-12-25, branch `learn-shell-upgrades`)
- **Series landing page:** `/lab/<topic>/<series-id>` — same `[slug]` route as chapters; a
  chapter slug wins on collision. `features/learn/SeriesLanding.tsx` (server) +
  `SeriesProgress.tsx` (client: Start/Continue button, ticked chapter cards). Copy comes
  from chapter 0 frontmatter; there is still no series metadata file.
- **New optional frontmatter:** `engineVersion` (shown as "<topic label> 5.9"; `unityVersion`
  still works), `hero` (banner image under /public; chapter page + landing page),
  `seriesDescription` and `prereqs` (YAML list → "Before you begin"), both on chapter 0 only.
- **New topic:** `unreal` in `TOPICS` (no content yet → no page until a chapter exists).
- **ShellSidebar:** now a topic-wide tree (every series, collapsible, current one open),
  "Filter by title" box, version label. Below xl: progress bar + native `<details>` drawer
  holding the same tree. The small-screen block is `lg:col-span-2` so it cannot take the
  article's grid column.
- **PageToc:** two levels (`##` and `###`). `extractHeadings` strips fenced code first and
  mirrors rehype-slug exactly: each space → hyphen ("A — B" → `a--b`), `_` kept, repeated
  headings get `-1`, `-2`. Checked in the browser: every TOC link resolved to an element.
- **New MDX components** (string props only): `<Callout type="note|tip|warning" title?>`,
  `<Figure src alt caption? mark?>` — `mark="x,y,w,h"` in percent outlines what to look at,
  `;` separates several boxes.
- **Breadcrumb** now includes the series (md+). Sitemap lists series pages.
- Existing series have no `seriesDescription`, so their landing pages show chapter 0's
  description ("Chapter 0 — …"). Add the field to each chapter 0.

## Session — Diagram layout fix + DiagramLint (2026-12-26, branch `learn-shell-upgrades`)
- **Bug:** `StateDiagram` drew every transition label on one fixed row and every box at a
  fixed 124 wide, so 5 states overlapped (castle-defense-03). `CycleDiagram` had the same
  fixed-size flaw (castle-defense-09: six boxes of text on top of each other). `TreeDiagram`
  silently dropped leaf sublabels (ember-hollow-03 thresholds were never shown).
- **Fix (mdx-components.tsx):** nothing is a fixed size any more. Box widths and viewBox
  width come from text-width estimates (`monoW`/`sansW`/`handW`, rounded up from measured
  Chrome values). `StateDiagram`: arrows that pass over each other get separate lanes,
  square-cornered routes on fixed per-lane columns, states spread until every label has a
  slot clear of other arrows. `CycleDiagram`: folds into two rows (out along the top, back
  underneath) when one row would exceed 720. `TreeDiagram`: leaves show `label|sub`.
  Each svg sets `minWidth = width * 0.85`; `.learn-diagram` scrolls sideways on phones.
- **Prevention — `features/learn/DiagramLint.tsx`:** dev-only, mounted on the chapter page.
  Measures real glyph boxes in the browser and flags text-on-text, text outside the
  drawing, text wider than its box, box-on-box, and a line drawn through text. Red outline
  + console.error + `<html data-diagram-issues>`. RULE: after adding or editing any
  diagram, open the chapter in `npm run dev` and check the console is free of
  `[DiagramLint]`. It does not run in the production build (no browser test runner here).
- Verified 2026-12-26: all 13 diagram pages report zero issues at 1400px and 375px.

## Session — Storm night theme (2026-12-26, branch `storm-hero`, cut from `learn-shell-upgrades`)
- **Dusk is now a storm night.** Same low-poly world; the atmosphere changed. All of it
  lives in `src/scene/storm/` and is dusk-only (dawn pays nothing):
  - `stormState.ts` — plain module object `{ amount, flash }` mutated once per frame by
    `StormDirector`; read by sky, ocean, boats, rain, window drops. NOT a zustand store
    (per-frame values). `STORM_WAVE_GAIN` is shared by `Ocean.tsx` (GLSL) and
    `BoatBuoyancy2.tsx` (JS) — change one without the other and boats leave the water.
  - `Storm.tsx` — `StormDirector` (theme lerp + lightning every 8-18s, two soft pulses),
    `Rain` (ONE draw call of line segments wrapped in a camera-following box, layer 2),
    `WarmLights` (lighthouse `windows*` materials go emissive; dock `DG_Lamp_Post` gets a
    point light + fake halo).
  - `WindowDrops.tsx` — post-process effect: water beads + running drops that refract
    the scene ("looking through a window"). Must be the FIRST effect in the composer.
- **`grade.ts` dusk regraded** to exposure 1 with small light intensities (was exposure
  0.2 with intensities of 10). Reason: `EffectComposer` sets the renderer to
  `NoToneMapping`, so exposure is ignored whenever the composer is mounted. Dusk now uses
  a `<ToneMapping>` effect instead. Dawn still has no tone mapping under the composer
  (pre-existing, left alone).
- **`Effects.tsx`**: dusk = WindowDrops + Bloom (high tier only) + Vignette + ToneMapping
  on 8-bit buffers. Bloom threshold 0.72 is in 0-1 terms because of the 8-bit buffers.
- **`SkyDome`**: storm cloud deck (3 noise octaves, skipped when `uStorm` is 0) and
  lightning lighting the clouds. Stars are off at dusk.
- **`LighthouseBeam`**: two back-to-back beams, narrower (`BEAM_END_R` 6.5).
- **`detectQuality.ts`**: Intel UHD/HD/Iris, SwiftShader and llvmpipe now count as
  `medium` tier. Core count and RAM said `high` for a 20-core laptop on integrated graphics.
- **Ocean fragment shader** now uses `fbm2` (2 octaves) and a 5-tap foam blur; 4-octave
  `fbm` is vertex-only. The old "NO per-pixel fbm" note above was not true before this.
- **Mobile / no-WebGL**: `MobileBackdrop` and `body::before` are storm navy; dusk adds a
  CSS-only rain layer (`.storm-rain`, transform-animated SVG tile).
- **Measured** (Intel UHD, 1430×1050, dev build, in-app browser): old dusk 55 fps; storm
  with half-float + bloom 41; final (medium tier: 8-bit, no bloom) 56. Discrete-GPU
  (high tier, with bloom) was NOT measured.
- **Gotcha:** never name two files that differ only by case (`storm.ts` / `Storm.tsx`) —
  works on Windows, breaks tsc and the Linux build on Vercel.

## Session — Storm pass 2: ships, volcanoes, night grading (2026-12-26, branch `storm-hero`)
- **Boats and the big ship are built in code** (`scene/storm/shipModels.ts`: `buildBoat`,
  `buildShip` → `{ body, lights }`, two draw calls per vessel). No Blender, no glb.
  `BoatBuoyancy2.tsx` now renders three fishing boats at the old catamaran berths
  (`BERTHS`) plus the ship; the dock glb's catamarans are still skipped by `BOAT_RE`.
  Vessel axes: +z bow, y = 0 waterline.
- **Big ship** sails `SHIP_START` → stops `SHIP_STOP_SHORT` units from the lighthouse
  (~6 min), then holds. The route is chosen to stay between the green volcano and the
  DEV LAB placard at the hero camera; retune with `?cam&debug` if the camera changes.
- **`scene/waveMath.ts`** = the CPU copy of the ocean wave height (moved out of
  BoatBuoyancy2). Must mirror the GLSL in `Ocean.tsx`.
- **`storm/Volcano.tsx`**: both craters (`CRATERS`, read from peaks.glb) get a molten cap,
  additive glow, flickering point light and looping smoke puffs (ONE `points` draw call).
  Runs in both themes; smoke is pale by day, dark at night.
- **`StormMaterials` (in `Storm.tsx`)** regrades every cheap material by `storm.amount`:
  land × `NIGHT_TINT` (low green — this is what stops the grass popping), windows and lava
  emissive, the baked `Cloud` blob goes smoke-grey, castle materials are dimmed but keep
  their red and get a small emissive floor so the castle never goes black.
- **Castle**: three torch glows + ONE flickering point light in front of the gate.
  Point lights are per-pixel on Lambert (three r144+), so keep the count low: lighthouse,
  dock lamp, castle, two craters = 5.
- **Beam**: back to one beam at the original width; fades out within ~14-46 units of the
  camera (`nearFade`) so it no longer whites out the island.
- **Flora sways** in storm wind (`StaggeredGroup`, after its reveal finishes).
- **Bloom is on for every tier with a composer** at dusk. Measured on Intel UHD,
  1425×900, dev build: 58-60 fps dusk, 60 dawn.
- **UI**: `.frost-panel` and the dusk NavBar are storm navy instead of pure violet.

## Session — Storm pass 3: brick castle, one wide camera, 3D on phones (2026-12-26, branch `storm-hero`)
- **Castle brick texture:** `tools/castle_bricks.py` (Blender, headless) imports
  `structures.glb`, paints a 128px brick tile (`tools/castle_brick.png`), box-projects the
  wall's UVs in world space, re-exports the glb. It does NOT touch `UVI_Harbour.blend`.
  **Re-run it after every fresh export of structures.glb** or the wall goes flat red:
  `blender -b --factory-startup --python tools/castle_bricks.py`. This is the first texture
  in any stage glb (`M_RedBrick` only).
- **emissiveIntensity gotcha:** three's default is 1. `intensity = base + small` is FULL
  glow. `StormMaterials` now scales the emissive *colour* for the castle instead, and sets
  `emissiveMap = map` so the glow shows bricks. This was the cause of the "washed-out red
  castle" at dusk.
- **Hero camera (layout.ts):** one look at every size — same angle (`AZIMUTH`,
  `ELEVATION` 0.5), distance `responsiveR` = clamp(104 / aspect, 78, 165). It looks ABOVE
  the islands (`targetFromR`, `LOOK_LIFT`) so they sit below the headline. Top of page =
  `zoomPosFromR`; scrolling pulls back 12% (`basePosFromR`). `fogPush` moves the fog out
  for far (phone) cameras; passed to `GradedAtmosphere` and `Ocean`.
- **Phones now get the 3D scene** (`detectQuality`: mobile → `enable3D: true`, tier `low`):
  no post-processing, no 3D rain; `SceneBackdrop` lays the CSS `.storm-rain` over the
  canvas for low tier at dusk. Hero is `min-h-[100svh]` on phones so the islands show.
  `MobileBackdrop` is now only for no-WebGL / reduced-motion. NOT tested on a real phone.
- **Placards:** background alpha 0.50 → ~0.27 in both themes.

## Session — Storm pass 4: floating fix, mouse camera, detailed vessels, side-on ship (2026-12-26, branch `storm-hero`)
- **Why boats sank:** the ocean mesh is coarse (a vertex every 17-37 units, `OCEAN_SIZE`
  1500 / `oceanSegments(tier)`). The shader only moves those vertices; between them the
  water is a flat triangle. Boats used the exact wave formula at their own position, which
  can be a metre off that triangle. `waveMath.surfaceHeight(x, z, segments)` now computes
  the same vertex heights as the GPU and interpolates across the same triangle (PlaneGeometry
  splits each cell along the b-d diagonal). `oceanClock.t` (written by Ocean.tsx) is the
  shared clock — boats used to run their own, started later. Plane local y = -world z.
- **Berths (`BERTHS` in BoatBuoyancy2.tsx):** four boats; the three at the jetty were
  checked for clearance against a top-down raster of `DG_Pier_Jetty`. The old catamaran
  spots overlap the jetty with the longer boats.
- **Ship:** side-on to the hero camera, bow toward -x. Anchorage blends by aspect ratio
  between `SHIP_WIDE` (right of the lighthouse, ≥16:9) and `SHIP_TALL` (behind the islands,
  ≤1:1) and eases there on resize. It starts `SHIP_RUN_IN` units out and closes in.
- **Vessel detail (`shipModels.ts`):** `paint` now colours per FACE (hard-edged bands);
  `rod` and `railing` helpers; hulls have anti-fouling/stripe/rail bands; ship has deck
  roofs, window bands, railings, lifeboats, radar mast, containers, a string of lamps.
  Still two draw calls per vessel.
- **Mouse parallax** no longer stops on the low tier (only reduced motion stops it).
  `QualityProvider` re-detects when the window crosses 768px — a desktop window that was
  narrow at load used to stay on the phone tier.

## Session — Storm pass 5: proportions, brighter night, thinner fog (2026-12-26, branch `storm-hero`)
- **World scale:** a person would be ~0.5 units tall (castle wall 3.5, lighthouse 6.4, jetty
  ~11 long). `SHIP_SCALE` 0.65 (22 long, a ~65 m coaster), `BOAT_SCALE` 0.85 (3.9 long).
  The ship at 1.1 was longer than a whole island.
- **Dusk grade brightened** (`grade.ts`): moonlight key 2.2, fill 1.3, hemi 0.5, ambient
  0.14, lighter ocean colours. **Fog** near 95 / far 340 (was 40 / 210, sized for the old
  60-unit camera). Ocean shader fog no longer starts at `uFogNear * 0.4`.
- **Moon sheen on water** (Ocean.tsx, storm only): normal roughened per pixel with noise,
  so the sheen breaks into moving glitter — the mesh is too coarse to show ripples itself.
  Strength = the `sheen * 0.22` line. Shore foam is brighter and reaches further in the storm.
- **Phone detection** = width ≤ 768 AND `(pointer: coarse)`. A narrow desktop window now
  keeps bloom, window drops and 3D rain. Real phones still get none of those.

## Session — Storm pass 6: spray bursts, no more banded sea (2026-12-26, branch `storm-hero`)
- **`storm/Spray.tsx`:** bursts of droplets from each island's waterline, ONE `points`
  draw call (layer 2). Shoreline points are found at runtime from `islands.glb` (farthest
  low vertex per compass slice, far side and points inside a neighbour skipped). Bursts are
  timed to the shore-foam pulse in Ocean.tsx (`sin(uTime * 1.4 + x * 0.22 + z * 0.17)`) on
  `oceanClock.t` — change one and change the other. Scaled by `storm.amount` (none at dawn).
  Islands only: volcano rocks and the dock get no spray.
- **Silk / zebra sea — cause and fix:** the ocean mesh is coarse, so anything driven by the
  swell height or the mesh normal (`vH`, `vNormal`) shows as long smooth stripes. In the
  storm the fragment shader now takes colour, whitecaps and sheen from per-pixel noise and
  barely from `vH`; the hard sun glint and fresnel tint fade out with `uStorm`. RULE: do not
  drive visible detail from `vH`/`vNormal` unless the mesh gets much finer. Dawn unchanged.

## Session — Storm pass 7: sea lit from the real wave trains, spray on rocks + jetty (2026-12-26, branch `storm-hero`)
- **Finding:** the four Gerstner trains in `waveDisp` are 3-14 units long but the ocean mesh
  has a vertex every 17-37 units, so the mesh cannot show them (it samples them as noise).
- **Fix (Ocean.tsx fragment, storm only):** `waveTrain()` recomputes the same four trains'
  height and slope PER PIXEL (`hn`, `nw`); colour, moon-facing shading, sheen and crest foam
  come from that. The numbers in the four `waveTrain(...)` calls must match the four
  `gerstner(...)` calls in `waveDisp` (and `waveMath.ts`). The two short trains fade out with
  camera distance (they shimmer far away). This replaces the noise-patch look from pass 6,
  which read as a maze. The geometry itself is still coarse — only the shading matches.
- **Spray** now also covers the volcano rocks (peaks.glb waterline verts within 18 units of
  a `CRATERS` entry) and the jetty (`/Pier_Jetty/` in dock.glb).

## Session — Storm pass 8: dense ocean mesh near the islands, shoreline ring waves (2026-12-26, branch `storm-hero`)
- **Ocean mesh is no longer an even grid.** `waveMath.oceanWarp` packs rows/columns round
  the origin (vertex every 2-3 units at the islands on high tier, 3-5 medium, 4.5-8 low) and
  stretches them toward the horizon. Same vertex count as before. `Ocean.tsx` builds the
  warped `PlaneGeometry`; `surfaceHeight` uses the same warp (and its inverse) so boats still
  sit on the drawn triangles. Change `WARP_LINEAR` or the curve in ONE place only (`oceanWarp`).
  `checkOceanWarp()` is the self-check. This supersedes every "mesh is 17-37 units" note above.
- **Shoreline rings (Ocean.tsx fragment, storm only):** islands are 8 hand-measured ellipses
  in the `shore(...)` calls; waves spread outward from the nearest one and fade ~25 units out,
  taking over from the open-sea trains near land. Shading only — not in the vertex shader or
  `waveMath`, so boats do not ride them. Re-measure the ellipses if islands move or are
  re-exported (the volcano-rock one is an estimate).

## Session — Storm pass 9: rings in the real surface, wind ripples (2026-12-26, branch `storm-hero`)
- **Shoreline rings now move the surface**, not just the shading: `shoreRing` lives in
  Ocean.tsx's shared GLSL (`common`, used by `waveDisp` and the fragment shader) and is
  mirrored in `waveMath.ts` (`shoreRing`, called from `waveHeight`), so boats bob on them.
  The island ellipses are ONE list, `SHORES` in waveMath.ts; the GLSL is generated from it.
  Supersedes pass 8's "shading only" note.
- **Silk look — cause and fix:** nothing in the shading was smaller than the 5-14 unit
  swell, so the sea shaded as long smooth folds. Three short crossing "wind ripple" trains
  (1.8-3.7 units, slope only, noise-jittered phase, faded out by 240 units from the camera)
  now tilt the per-pixel normal; the moon highlight is tight (pow 60) so it lands as glints.
- **Close-up ripples (pass 9b):** within ~70 units of the camera (`near` in the Ocean
  fragment shader) the wind ripples get 1.7x stronger and two shorter trains (1.1 and 0.7
  units) fade in. The hero camera (78+ units out) barely sees them; the route cameras do.

## Session — Storm pass 10: waves roll toward the hero camera (2026-12-26, branch `storm-hero`)
- **`WAVE_TRAINS` in `waveMath.ts`** is now the ONE list of open-sea wave trains
  ([dir x, dir y, steepness, wavelength, speed], ocean-plane coords). Ocean.tsx generates
  both the vertex `gerstner(...)` lines and the fragment `waveTrain(...)` lines from it, and
  `waveHeight` loops over it. Supersedes the "numbers must match in three places" notes.
- The two long trains point at the hero camera (world +z), so distant crests lie across the
  screen like surf seen from a beach. Aimed along +x (before) they read as vertical stripes.
  Applies to dawn too. If the hero AZIMUTH changes, re-aim the first two entries.
- Checked 2026-12-26 (in-app browser): dawn desktop home + /games, dawn and dusk at
  375x812 — all 60 fps, boats afloat. Known, not fixed: on a phone at dawn the sky/fog fills
  the upper half as a flat orange block and the orange hero button text is hard to read on it.

## Session — Dawn pass + low-tier colour fix (2026-12-26, branch `storm-hero`)
- **Low tier (phones) showed different colours from desktop — root cause:** custom
  ShaderMaterials wrote linear colour straight to the screen. Tiers with the effect composer
  got the conversion from the composer's last pass; the low tier (no composer) did not, so
  the sky/sea were too dark and too saturated (the "orange block" at dawn, the very dark
  phone dusk). Fix: `#include <colorspace_fragment>` after the final `gl_FragColor` in
  Ocean, SkyDome (both shaders) and LighthouseBeam. RULE: every new ShaderMaterial that
  draws to the screen ends with that include. Not yet added to the small additive shaders
  (rain, spray, smoke, SoftGlow) — they are slightly dimmer on the low tier.
- `GradedAtmosphere`: on the low tier only, renderer tone mapping = ACES at dusk, none at
  dawn, to match what the composer tiers show.
- **Dawn ghost buttons were orange on peach:** the dawn rule `[class*='text-gold']` also
  matches `hover:text-gold`. Ghost buttons now carry `.btn-ghost`; dawn styles them as dark
  ink on a cream glass pill (globals.css).
- Checked at dawn: 1920x1080, 1366x768, 768x1024, 375x812 (emulated). Dawn theme concept
  ideas were offered to the owner; none built yet.

## Session — Dawn concept: misty sunrise, the morning after the storm (2026-12-26, branch `storm-hero`)
- **`scene/dawn/Dawn.tsx`** (mounted next to `<Storm />`): `Mist` (three merged horizontal
  sheets at y 0.7/1.5/2.4 over the archipelago, noise alpha, ONE draw call) and `Gulls`
  (9 two-triangle gulls orbiting the lighthouse, animated in the vertex shader, ONE draw
  call). Both scale by `1 - storm.amount` and are hidden at dusk. Layer 2.
- **SkyDome** (`uStorm < 0.99` block): departing cloud bank on the -x side, sun rays fanning
  from `uSunDir`, pale horizon haze. **Ocean**: dawn sun glitter from three small ripple
  trains (`uStorm < 0.99` block). **Volcano** smoke thins to 40% at dawn (`uThick`).
- **Effects**: going dusk -> dawn, the dusk composer stays for `DRY_OFF_MS` (4 s) so the
  window drops fade with `storm.amount` instead of vanishing. Known: the tone curve still
  pops when the composer swaps after those 4 s.
- Tuning knobs: mist density = `a *= 0.2` in Dawn.tsx; glitter = `glit * 0.55` in Ocean.tsx.
  First attempt (0.34 / 0.8, fog near 72) washed the whole scene out.
- Not built: mist thinning on scroll.
- **Dawn follow-ups (same day):** sun glitter = tight sparkle (pow 110) + wide warm sheen
  (pow 18) in Ocean.tsx; mist thins to 20% over the first screen of scroll
  (`useScrollStore.heroProgress`, eased in Dawn.tsx). **`ParticleField` at dawn** drew dark
  purple dots with `multiply` blend — they read as dirt on the lens over the peach sky. Now
  pale warm motes, normal blend; it also reads `s.resolved` (was `s.theme`, wrong for auto).
- **Dawn sun moved left** (`grade.ts` dawn `bodyDir` [-62, 10, -90]) so the glitter path
  falls on open water, not under the placards. The SkyDome cloud bank now sits on whichever
  side is away from the sun (`-d.x * sign(sd.x)`). On portrait phones the sun disc is
  off-screen to the left.
- **Hard line across the top of the hero (the horizon):** the far sea fades to the FOG
  colour, but the sky behind it was the sky gradient (already part-way to `skyTop`), so the
  sea's far edge showed as a line at every screen size. SkyDome now takes `uFog` and blends
  the sky into the fog colour at and below the horizon (`smoothstep(0.0, 0.22, vDir.y)`).
  RULE: if fog colour or sky colours change, the horizon still matches because of this blend.

## Session — Moon reflection, sun/moon fitted to the screen (2026-12-26, branch `storm-hero`)
- **`fitBodyDir` / `discDir` in `archipelago/layout.ts`:** the grade's `bodyDir` is placed for
  a wide screen. `fitBodyDir` turns it toward the middle of the hero view until it fits the
  screen's width (lighting + reflections use this). `discDir` also lowers the DRAWN disc ~6
  degrees on tall screens, or it hides behind the hero buttons on phones. `SkyDome` takes the
  disc direction as a `bodyDir` prop (it must not import the archipelago layout).
- **Moon** lowered (`grade.ts` dusk `bodyDir` y 12 -> 7). **Moon reflection** (Ocean.tsx storm
  block, `moonPath`): a wedge of water under the moon, lit on wave faces tilted toward the
  viewer, added AFTER the fog at reduced strength. A true mirror highlight was tried twice
  and gave nothing visible (moon too low, storm waves too steep) — do not go back to it.
- The dev FPS HUD (top-right) covers the sun/moon on phone-size views: hide it before
  judging whether they are on screen.
- Measured this pass (Intel UHD, dev build): 60 fps at 375x812 both themes, ~50 at 1230x1051
  dusk, 37-39 at 1920x1080 both themes (dawn code was not touched, so that is not this change).

## Session — Pixel budget for the 3D canvas (2026-12-26, branch `storm-hero`)
- **Finding:** the scene is fill-rate bound. Intel UHD, dusk, dev build: 1.04 MP -> 58 fps,
  1.43 MP -> 47, 2.06 MP (1920x1080) -> 35. About 14 ms per million pixels, linear.
- **Fix (`SceneCanvas.tsx`):** `PIXEL_BUDGET` per tier (low 1.0 MP, medium 1.1, high 3.2).
  Above the budget the canvas `dpr` drops below 1 and the browser scales the canvas up; DOM
  text is unaffected. 1920x1080 on medium renders 1387x786 -> 60 fps in both themes.
  1366x768 and smaller are untouched (already under budget).
- `high` budget is a guess (no discrete GPU measured). Any new full-screen effect raises the
  ms-per-megapixel cost: re-measure at 1920x1080 and lower the budget if it drops under 60.
- **Pale band under the nav bar at dusk (wide screens):** not a DOM overlay. The far sea and
  low sky both fade to the dusk fog colour, which was lighter (#1c2747) than the water in
  front of it. Dusk fog is now `#111a35`. RULE: keep dusk `fog.color` close to `ocean.deep`.

## Session — Sun/moon placed from the camera's horizon, moon reflection reworked (2026-12-26, branch `storm-hero`)
- **`discElevation(camY, w, h)` in `archipelago/layout.ts`** replaces `discDir`. The disc is
  now a camera-relative sky object: its height is an angle above the sea's far edge as that
  camera sees it (+ lower on tall screens, to clear the hero buttons). `SkyDome` and `Ocean`
  both take it as a `discElevation` prop. `grade.ts` `bodyDir` y no longer sets the disc's
  height on screen (it still sets the light direction).
- Dusk `bodyDir` x 40 -> 62: moon sits right of the centred headline.
- **Moon reflection (`moonPath`, Ocean.tsx):** gaussian band around the moon's bearing,
  narrow far / wide near, glints only on wave faces tilted toward the viewer, cut off above
  the moon's lower edge (`uMoonFoot`). Earlier attempts — mirror highlight (invisible) and a
  flat lit wedge (read as a pale rectangle) — are noted in the shader comment.
- Known: on 768x1024 at dawn the sun sits partly behind the quote line and left button.

## Session — Ship sails in, closer hero start, disc under the hero text on tall screens (2026-12-26, branch `storm-hero`)
- **Ship entry (`BoatBuoyancy2.tsx`):** starts `SHIP_ENTRY` (70) units out along +x and eases
  to its anchorage (`SHIP_ENTRY_RATE`), about 10 s. Skipped under reduced motion.
- **Hero camera (`layout.ts`):** top of page = `R * HERO_ZOOM` (0.93), scrolling pulls back to
  `R * SCROLL_PULLBACK` (1.24), so the scene drops away and rises as you scroll. 0.88 pushed
  the dock under the footer at 1366x768 — check that size before going closer.
- **`discElevation(camY, pitch, w, h)`** now takes the camera's look angle. Wide screens:
  disc on the horizon (unchanged). Tall screens (w < h): disc at a fixed height on SCREEN
  (`DISC_SCREEN_Y` 0.37 from the top), which is just under the hero buttons; blends in
  between 1:1 and 4:5. Fixes the dawn sun behind the hero text at 768x1024.
- **Fishing boats motor in too (`BERTHS` in BoatBuoyancy2.tsx):** each berth has `from`
  (start offset, open water) and `delay`; the boat runs straight in over `BOAT_ENTRY_TIME`
  (14 s), bow along the route, turning to the berth's `yaw` over the last fifth. Berth yaws
  were flipped 180 degrees so boats arrive bow-first. Routes are hand-picked to miss the
  jetty, islands and each other — re-pick `from` by eye if a berth moves. Skipped under
  reduced motion. Measured after this (Intel UHD, dev): 1920x1080 dusk 58 fps, dawn 59-60;
  375x812 dusk 60.

## Session — Shore foam: the foam map was mirrored (2026-12-26, branch `storm-hero`)
- **Root cause of every stray foam shape (slab on Contact, arcs on Games):** the foam
  prepass camera looks straight down with its top edge toward world -z, but the ocean shader
  looked the map up with +z. The whole map was mirrored front to back, so each island's
  shoreline was drawn on the opposite side of the scene. Fixed in Ocean.tsx:
  `worldUV = vec2(vPos.x, -vPos.z) / uSize + 0.5`. An earlier commit the same day (e4b9832)
  treated symptoms of this; its notes about "height averaging" and "skirt triangles" were
  wrong about the cause.
- **How it was found:** paint the sea with the raw map (`gl_FragColor = vec4(e, ...); return;`)
  and compare with the visible islands. RULE: when a map-driven effect is in the wrong
  place, look at the map before tuning the effect.
- **Shore foam is now distance to land:** eight samples of a land/no-land mask (`landAt`,
  ground at y > -0.25) on a ring of radius `reach` (2 to 4.4 units, more in the storm,
  breathing with `pulse`). Width knob = the `reach` line; strength = the final `mix`.
  The map is sampled with NearestFilter (linear blending drew wiry lines round anything
  standing over deep water).
- **Boats and the ship are on layer 2** (`offFoamMap` in BoatBuoyancy2.tsx) so they are not
  in the foam map. The jetty still is, and gets foam round it.
- peaks.glb's old water plane (`Plane.004`) is skipped (`skipWaterPlane`). ArchModel `skip`
  props are module-level functions: an inline arrow re-merged the glb on every render.
- RULE: no backticks in GLSL comments inside template strings (broke the build three times).
- Measured after this (Intel UHD, dev): 1920x1080 dusk 56 fps; 1366x768 60 on all pages.

## Session — Islands lifted clear of the Leo panel on square and portrait windows (2026-12-26, branch `storm-hero`)
- `lookLift(R)` in `archipelago/layout.ts` replaces the fixed `LOOK_LIFT`: wide screens
  0.16 (unchanged), square/tablet-shaped 0.035 (islands sit higher, in the band under the
  hero buttons), narrow phones 0.1 (no Leo teaser there; keeps clear of the sun/moon).
  R stands in for the window shape (R = 104 / aspect).
- Checked: 704x930, 900x900, 768x1024, 375x812, 1366x768, 1920x1080.
- NOT fixed: landscape windows between about 4:3 and 3:2 (1024x768, iPad landscape). The
  islands fill the width and the hero buttons leave no room to lift them, so the Leo teaser
  still covers the lighthouse corner. The fix there belongs on the teaser (Leo.tsx), not
  the camera. At 1366x768 the anchored ship sits behind the teaser.

## Session — Sun/moon never drawn over open water (2026-12-26, branch `storm-hero`)
- On tall and squarish windows the real horizon is up behind the hero text / nav bar, so
  `discElevation` draws the disc lower on screen. It used to sit on open water with waves
  round it. Ocean.tsx now ends the sea in fog just under the disc (`skyline`, from
  `uMoonFoot`, in the horizon fog block): the visible horizon comes down to the disc.
  On wide screens the disc is on the true horizon and nothing visible changes.
- `DISC_TALL_FROM = 1.35` in layout.ts: windows narrower than 1.35:1 use the on-screen
  placement (was: only narrower than 1:1). Needed because `lookLift` tilts the camera down
  for those shapes and their horizon went behind the nav bar.
- The three constraints that forced this: disc visible, not behind the hero text, islands
  clear of the Leo panel. Showing real sky under the buttons breaks the third.
- Checked both themes: 375x812, 768x1024, 900x900, 1366x768; dusk only: 1100x900,
  1024x768, 1920x1080.

## Session — Sun/moon hidden by land; no ripple checkerboard on phones (2026-12-26, branch `storm-hero`)
- **Sun/moon showed through islands** on close-up pages (phone/tablet, Contact and Games at
  dawn). The disc has no depth test and was in the transparent pass, drawn last. Now:
  Ocean mesh `renderOrder -20`, sky dome -10, disc mesh -9 with `transparent: false`
  (additive blending still applies), land 0. Sea and sky first, disc over them, land over
  the disc. RULE: `renderOrder` on a Group sorts before everything else (three's
  groupOrder) - put it on the mesh. Doing it on the group drew the disc under the sky.
- **Checkerboard sea on phones at dusk:** from the far phone camera the wind ripples are
  ~10 px long and three regular trains that small read as a grid. Ocean.tsx storm block:
  ripples now also fade by size on screen (`px = length(fwidth(vPos.xz))`, full at 10+ px
  per ripple, gone under 5) and their phase jitter is 4.5 units (was 2.5).
- Checked: phone + tablet, Games / Dev Lab / Contact, both themes; hero phone, tablet,
  1366x768, 1920x1080 (60 fps dusk).

## Session — More sea toward the top, sun/moon lifted off the water; production build measured (2026-12-26, branch `storm-hero`)
- **Ocean.tsx horizon fog:** the sea keeps its colour further out than the land's fog
  (`uFogNear * 1.3`, `uFogFar * 1.45`, ocean shader only) and the haze band at the horizon
  is narrower (`abs(V.y)` 0.1, was 0.18). The sea used to fade out half way up the screen;
  it now runs up behind the headline. `skyline` ends 0.035 rad below the disc's foot, so
  the disc stands clear of the water.
- **layout.ts `discElevation`:** wide screens +0.068 above the far sea edge (more and the
  nav bar covers the disc at 1366x768). Tall/squarish: `DISC_SCREEN_Y` 0.27 (tablet,
  square), `DISC_SCREEN_Y_PHONE` 0.35 (hero buttons end at 28% on phones).
- **Production build** (`next build` + `next start`, Intel UHD): 60 fps at 375x812,
  768x1024, 1366x768, 1920x1080 in both themes on the hero; /games 1920x1080 dusk 57.
  Build check without stopping the dev server: `git worktree add --detach ../uv-i-buildcheck`,
  junction `node_modules` into it, build there; REMOVE THE JUNCTION (`cmd /c rmdir`) before
  `git worktree remove --force`, or it deletes the real node_modules.
- /_vercel/insights and /_vercel/speed-insights scripts 404 on a local production server:
  expected, they exist only on Vercel.

## Session — Dawn: golden-hour light, frozen sunrise shadows, flicker under the castle fixed (2026-12-26, branch `storm-hero`)
- **Flicker under the castle (dawn only):** a mist sheet (`MIST_LAYERS` in `dawn/Dawn.tsx`) was
  at y 2.4, exactly the height of the flat ground under the castle (z-fighting). Layers are now
  0.42 / 1.08 / 1.72. RULE: never put a horizontal sheet at a round height; island ground is
  flat at 0.0, 0.6, 2.4 and 3.0.
- **Dawn lighting (`grade.ts`):** one low warm sun from the left (`key` 2.1, dir [-60, 30, -18]),
  cool sky fill from the camera side, hemisphere 0.55. The old steep white key from the front
  lit every face the same, which is why dawn looked flat. Fog near 85 -> 105.
- **Sunrise shadows (`GradedAtmosphere` in ArchipelagoScene.tsx):** the key light casts shadows
  at dawn on medium/high tier only. The 2048 map redraws for `SHADOW_SETTLE` (16 s) after load
  or a theme switch, then is frozen (`shadow.autoUpdate = false`). Merged meshes and flora have
  `castShadow`/`receiveShadow` set in `merge.ts`. Boats and the ship cast nothing. If anything
  on land is ever moved after the freeze, set `key.shadow.needsUpdate = true`.
- **Effects.tsx dawn:** bloom threshold 0.9 (was 0.75: sand and mist bloomed into a haze),
  plus HueSaturation 0.04 and BrightnessContrast 0.1 in the same pass.
- Measured (Intel UHD, dev): dawn hero 60 fps at 1366x768, 1920x1080, 375x812; /games 60.
- Also this session, not recorded earlier: the surf band breaks into patches away from the
  waterline (`lace`, commit 471f4ab).

## Session — Dawn sky with clouds and god rays; islands shifted left; no particle dots at dawn (2026-12-26, branch `storm-hero`)
- **Dawn sky (`SkyDome.tsx`, `uStorm < 0.99` block):** blue overhead (`skyTop` #4a8fdc), violet
  band, orange low down; scattered fluffy clouds from noise, lit on the sun side (the same
  noise sampled a step toward the sun gives the lit/shaded side). The sky-to-fog blend at the
  horizon is narrow at dawn (0.07, was 0.22): close-up pages only see the low sky. The old
  one-sided "departing cloud bank" and horizon haze are gone.
- **3D clouds + god rays (`dawn/Dawn.tsx`):** `Clouds` = low-poly puffs merged into ONE mesh
  (`CLOUDS` list); `SunShafts` = camera-facing additive ribbons, ONE draw call, from a cloud
  down to each `SHAFT_TARGETS` point, along the dawn key light direction (so they agree with
  the shadows). Both fade with `1 - storm.amount`, layer 2. Scenery clouds are kept behind and
  beside the islands; none between the islands and the hero camera.
- **Islands shifted left on wide screens (both themes):** `heroShift(w, h)` in layout.ts moves
  the hero camera and its target +8 on world x at 16:9, fading to 0 at 5:4 (same blend as the
  ship's anchorage). Applied in `NarrativeCamera.tsx`. Route cameras are not shifted.
- **`ParticleField` is dusk-only.** Twice reported as purple dots at dawn (first dark, then
  cream). It now does not run at dawn and clears its canvas on a theme switch.
- Measured (Intel UHD, dev): dawn hero 60 fps at 1366x768, 1920x1080, 375x812; dusk 1366x768 60.

## Session — God rays from the sun disc, clouds tied into the scene, lower hero camera (2026-12-26, branch `storm-hero`)
- **Hero camera lower:** `ELEVATION` 0.5 -> 0.43 in layout.ts (both themes). The horizon and a
  band of sky now sit behind the headline. Every disc/skyline number was left as is.
- **Sun shafts start at the disc:** `SkyDome.tsx` exports `discDirection` (unit vector camera ->
  disc, written every frame). `SunShafts` in `dawn/Dawn.tsx` runs each ribbon from a point
  170 units along it to its `SHAFT_TARGETS` entry, so on screen they fan out from the sun.
- **Dawn key light** dir [-55, 30, -45] (was [-60, 30, -18]): between side light and the
  disc's bearing, so shadows and shafts point the same way. Fill 0.65.
- **Clouds belong to the scene:** lilac-grey self-glow + gold from the key light (a near-white
  glow made them look pasted on); they cast into the frozen shadow map; `CLOUD_SHADES` (the 6
  shadows nearest the islands) darken the water in Ocean.tsx (`uShade[6]`, `uShadeDir`, dawn
  block only). Sun disc has a soft edge at dawn (`uSoft`) and a wide warm bloom in the sky.
- **Cost notes:** 12 water shadows with a square root each cost ~5 fps at 1920x1080 (hero);
  6 with squared distances cost nothing measurable. Sky cloud lighting is only computed
  inside a cloud (`if (cover > 0.001)`).
- **Frame rate NOT settled:** at the end of this session the machine measured 43-45 fps on
  /games at 1920x1080 in BOTH themes (dusk was 57 earlier the same day and was not touched),
  so those readings are not comparable. Hero dawn 1920x1080 read 60 after the shadow trim.
  Re-measure on a fresh start before trusting any number from this pass.

## Session — Open-water shot + calm mode behind content; boat flicker fix (2026-12-26, branch `storm-hero`)
- **Shot names (owner's vocabulary):** drone view = hero; dock shot / lighthouse shot /
  beach shot = `ROUTE_CAMERAS` for /games, /lab, /contact; **open-water shot** = only sea in frame.
- **Open-water shot (`NarrativeCamera.tsx`):** camera stays at the pulled-back hero position
  and tilts down to look at the water 14% of the way toward the islands (`WATER_AHEAD`).
  Home: scrolling the first screen pulls back AND tilts into it (`tilt`). Every inner page
  sits on it (the `ROUTE_CAMERAS` shots are now only the punch-in before a page switch), so
  inner page -> inner page moves nothing. Back to Home = slow push-in (`LERP_ARRIVE`, 2.5 s).
  An inner page opened directly starts on open water.
- **`openWater.amount`** (plain object in `cameraStore.ts`, 0 islands .. 1 only sea), written
  every frame by NarrativeCamera. Readers: Ocean `uCalm` (ripples, glitter, cloud shadows,
  moon path off; shore-foam samples and the foam prepass skipped), WindowDrops (15% left),
  Rain (40% left).
- **Calm mode (`cameraStore.calm`, `SceneCanvas.tsx`):** on above 0.97, off below 0.9. The
  canvas renders at `CALM_SCALE` 0.7 of its normal resolution and 30 fps (`frameloop="demand"`
  + `CalmTicker`). Measured (Intel UHD, dev, 1920x1080 dusk /games): page 43 fps before,
  60 after; scene itself is capped at 30 by design.
- **Camera `near` is 1** (was three's default 0.1): depth precision. With 0.1 the boats'
  window panes (6 mm off the wall) and the foredeck hatch flickered from the hero camera.
  Hatch and panes were also moved clear in `shipModels.ts`. RULE: nothing may come within
  1 unit of a camera; keep overlapping faces at least 0.015 apart.
- **How the flicker was found:** copy the canvas for 40 frames, count per-pixel brightness
  reversals, paint those pixels on an overlay. It was the boats, not the dock or the mist.
- NOT done yet (agreed next steps): tilt-down transition with lightning / cloud pass on
  placard and menu clicks; replacing `.frost-panel` blur with flat panels.
- NOT checked: phone, tablet, reduced motion, placard clicks, dawn at 1920x1080.

## Session — Scroll steering, nav menu on the right (2026-12-26, branch `storm-hero`)
- **Home scroll (`NarrativeCamera.tsx`):** the islands are steered by SCREEN POSITION, not by
  an eased tilt. `c` = where their middle should sit (middle of the band between the nav bar
  and the content's top edge, then off the top past 60% scroll); the pitch and sea look-point
  are solved from it each frame. The drone pulls back to `FAR_PULL` 1.5x the old distance.
  Two eased-tilt curves were tried first: one let the content edge slice the islands, the
  other pushed them under the nav bar. Inner pages use the same far position (`DYN_FAR`).
- **Sun/moon + haze line hold the hero framing** (`discElev` in ArchipelagoScene.tsx clamps
  the pitch passed to `discElevation`). Without it, on tall/squarish windows the disc and
  the sea's haze line followed the tilt down and the islands stood in sky.
- **NavBar:** links sit on the right, before the theme switcher. Dawn rule
  `header.fixed nav` is now `nav[aria-label='Mobile']`: the bare selector also matched the
  desktop links and drew a cream box behind them.
- Checked mid-scroll: dawn 1000x760 (30/50/70/85%), dusk 1366x768 and 375x812 (50%).

## Session — Page cut: landmark shot, tilt to water, lightning / cloud pass (2026-12-26, branch `storm-hero`)
- **Sequence from Home (placard or menu click):** landmark shot for `SHOT_MS` (700, in
  `cameraStore.ts`; NavBar and LandmarkOverlay both use it) -> `endZoom()` (bumps `cutId`)
  + `router.push` -> the look drops to the water in front of the drone (`LERP_TILT`) while
  it drifts out to the shared open-water spot (`LERP_DRIFT`) -> the page rises 36px over
  0.5 s (`app/PageTransition.tsx`).
- **Accent on `cutId` change:** dusk = lightning strike + `storm.wash` (WindowDrops run
  fast and heavy for ~1.5 s), in `StormDirector`. Dawn = `.cloud-pass` white-out div over
  the canvas, mounted by `SceneBackdrop` for one second per cut (so a theme switch cannot
  replay it).
- Inner page -> inner page: no cut, no camera move. Deep link: starts on open water.
  Browser back/forward from Home to an inner page: tilt to water, no landmark shot, no accent.
- Verified by timing log only (click 206 ms, cloud pass on 923, off 1927, landed on
  /contact). The white-out and the lightning frames themselves were NOT seen in a
  screenshot: watch them once by eye.
- Capturing the canvas from page JS goes black once calm mode is on (frameloop "demand"):
  use real screenshots for anything behind content.
- **Cut tuning (same day):** during the landmark shot the page and placards fade out
  (`html[data-shot]`, set in `SceneBackdrop`, styled in globals.css) and come back only when
  the new pathname arrives (2.5 s failsafe). Before this the hero headline sat over the shot
  and flashed back over the lightning at the cut. Both accents now SEEN frame by frame
  (dusk Home -> Dev Lab / Contact, dawn Home -> Games, 1366x768) with an on-page clock +
  spaced screenshots; the islands leave through the top within ~0.3 s of the cut.

## Session — Flat panels, sideways drift between inner pages (2026-12-26, branch `storm-hero`)
- **`.frost-panel` has NO backdrop blur any more** (both themes): flat tint, dusk
  `rgba(13,15,40,0.8)`, dawn `rgba(244,238,224,0.86)`. Only calm water sits behind content,
  so the blur hid nothing and cost a canvas blur per frame. The name stays (dozens of uses).
  NavBar, Leo and the `/lab/...` shell headers still blur (small, or no 3D behind them).
  The "backdrop-filter creates a containing block for fixed children" gotcha no longer
  applies to `.frost-panel`.
- **`app/PageTransition.tsx`:** inner page -> inner page = sideways drift with a slight roll,
  direction from the nav order (`ORDER`: lab 1, games 2, contact 3). To/from Home = rise, as
  before. A new top-level page needs an entry in `ORDER` or it just rises.
  `main { overflow-x: clip }` stops the drift widening the page.
- Checked 1366x768: dusk Games -> Contact (60 fps after), dawn Dev Lab, dawn Home mid-scroll.
- **Inner-page slide, corrected (same day):** the first version (short drift + fade) dipped to
  the sea colour mid-switch. Two causes. (1) Translucent panels cross-fading let the water
  show through. (2) The real one: Next's `children` is a router slot, so the OUTGOING
  wrapper re-rendered as the NEW page. `FrozenRoute` in `app/PageTransition.tsx` pins
  `LayoutRouterContext` (a Next internal import) for the outgoing page. Now both pages move
  as one strip, a full page width, full opacity, shared `SLIDE` timing. RULE: any exit
  animation on a route change needs `FrozenRoute`, or it animates the wrong page.
  `html { overflow-x: clip }` + `main { overflow-x: clip; position: relative }` stop the
  sideways scrollbar. Query-string-only navigation inside a page will not re-render through
  the frozen context (nothing uses it today; GamesView reads `window.location`).
- **No lightning behind content:** `flash *= 1 - openWater.amount` in `StormDirector`.
  The strike on a page cut still shows because the water has not taken over yet.
- Seen frame by frame at 1366x768: dawn Games -> Contact, dusk Contact -> Dev Lab.
  The lightning mute was NOT watched (one line; needs a minute of looking at dusk content).
- **Strip of sea between the sliding pages (same day):** the incoming page starts about a
  frame after the outgoing one (it has to mount), so at full speed a gap up to ~45px opened
  (measured: gap grew with speed). The outgoing page now leaves 30 ms late
  (`delay: 0.03` in the exit variant), so they overlap instead. Measured after: widest gap
  0px over six switches at 1366x768. If the slide gets faster or a page gets heavier to
  mount, re-measure (sample `main > div` rects on a 4 ms interval during a switch).

## Session — Share card (link previews) (2026-12-26, branch `storm-hero`)
- **Why previews showed no image:** `studioConfig.siteUrl` was `https://uvinteractives.com`,
  which does not resolve, and every og:image / canonical / sitemap URL is built from it.
  It is now `https://uv-i.vercel.app`. Switch it back the day the custom domain is live.
- **Card = static file `src/app/opengraph-image.jpg`** (1200x630, 144 KB; WhatsApp wants it
  small) + `opengraph-image.alt.txt`. The old `opengraph-image.tsx` edge route is deleted.
  It is a real capture of the dusk hero with logo and text drawn over it in the browser
  (2D canvas over the WebGL canvas, posted to a throwaway local receiver). To redo it: load
  Home at 1200x630 dusk, wait ~25 s for the ship, draw the WebGL canvas (the one whose
  `getContext('2d')` is null) inside a rAF, add scrim + `/uv-logo.png` + text, `toBlob` JPEG.
- **A page's own `openGraph` REPLACES the site-wide one**, including the file-based image.
  `pageMetadata` now repeats `SHARE_IMAGE` (lib/seo/metadata.ts). Any page that writes its
  own `openGraph` without it goes out with no preview image.
- Checked in dev: og:image + twitter:image present on /, /games, /contact, /lab, /lab/unity.
  NOT checked: the real preview in WhatsApp / LinkedIn / Slack (needs the deploy; LinkedIn
  and WhatsApp cache old previews, use LinkedIn's Post Inspector to refresh).
- **Stills (same day):** `?shot=3840` on any page renders the 3D canvas that many pixels wide
  (`SHOT_WIDTH` in SceneCanvas.tsx, ignores the pixel budget; a few fps on Intel UHD). Used
  for the retaken share card (beam passing under the ship, not over it) and for 4K
  wallpapers in `wallpaper/` (local only, listed in `.git/info/exclude`).
  Picking the beam angle: the beam turns once every 8.98 s (`BEAM_SPEED` 0.7), so grab a
  contact sheet of 20 thumbnails 0.45 s apart, pick one, and capture a whole period later.
  GOTCHA: find the WebGL canvas with `canvas[data-engine]`. Probing with
  `getContext('2d')` on a canvas three has not claimed yet gives it a 2D context and the
  scene then fails to start ("existing context of a different type").

## Session — Phone performance + phone rain (2026-12-26, branch `storm-hero`)
- **Report:** "performance in my mobile is very low" and the phone rain "look like parallel
  lines". Could NOT be measured: no real phone here, and the emulated phone on this laptop
  ran 60 fps before and after. Everything below is cost removed by reasoning, not by numbers.
- **Ocean `lite` prop (low tier):** compiles the fragment shader with `#define LITE`: no
  per-pixel shoreline rings, no wind ripples, no cloud-shadow loop, 4 shore-foam samples
  instead of 8. Foam map 512px, redrawn every 30 frames (`LITE_PREPASS_EVERY`).
  RULE: a new per-pixel ocean feature goes inside `#ifndef LITE` unless phones need it.
- **Phone rain is the 3D `Rain` now** (380 lines, one draw call). The CSS `.storm-rain`
  overlay is no longer laid over the canvas: it was one tile of five streaks repeated (the
  "parallel lines") and a second full-screen layer to blend each frame. `.storm-rain` is
  still used by `MobileBackdrop` (no WebGL / reduced motion).
- **`SceneCanvas.tsx`:** low tier `MAX_DPR` 1 (was 1.25), budget 0.6 MP. `PhoneGovernor`
  measures fps every 2 s on the low tier; under 45 it renders 18% fewer pixels across, floor
  `PHONE_MIN_SCALE` 0.7. If a step gains under 8% fps the limit is not pixels (battery saver's
  30 fps cap, background tab): the step is undone and it stops for good.
  GOTCHA: with the Browser pane hidden the page is throttled to 30 fps and the governor
  steps down; show the pane before judging phone resolution.
- **Nav bar has no backdrop blur on phones** (`@media (max-width: 768px) and (pointer: coarse)`
  at the end of globals.css): blurring over a moving WebGL canvas is re-done every frame.
- Not done, next levers if a real phone is still slow: drop the 5 point lights on low tier,
  cap the low tier at 30 fps, or fall back to `MobileBackdrop` when the governor hits its floor.

## Session — The Unfinished Game: `/dive` prototype (2026-12-27, branch `unfinished-game`)
- **New direction (locked with the owner):** a submarine dives through a cut-out block of ocean;
  each depth adds a layer: physics, art, light, sound, juice, ship it. Violet & Gold, clay UI,
  one brass gauge, pink sunrise ENDING (no theme switcher in the world). Steering is the main
  way through, scrolling the backup. Style frames: `art/styleframes/` (Blender, `block.py`).
- **Everything is in `src/dive/`, plain three.js, no R3F, no model files.** `sim.ts` = rules
  (movement, pickups, scroll path; check: `node src/dive/sim.check.mjs`). `kit.ts` = geometry
  builder. `world.ts` = all props, seeded. `shaders.ts` = one lit shader + translucents.
  `engine.ts` = camera, input, frame loop. `store.ts` = only what the UI draws. `Dive.tsx` = UI.
- **A layer is a uniform easing 0..1.** `count` (pickups reached) is the one progress value for
  steering and scrolling. Every prop carries its own grey box in the same mesh (`aAux.x` = 1
  prop, -1 box); the art flood (`uArtR`, a growing sphere) swaps them in the vertex shader.
- **Scale trick:** the sub is 1.12 on the poster and 0.27 in play (`HERO.scale`, `PLAY_SCALE`).
- **The seed (`?sea=1..9999`) varies the reef and fish only.** Route, pickups, cabinet fixed.
- **Site shell steps aside on `/dive`** (`app/SiteOnly.tsx`, `isBare`): no old 3D, nav, Leo, loader.
  The old world is untouched. Delete it only after `/dive` passes on the owner's real phone.
- `/dive` is `noindex` until it becomes the home page.
- `?debug` exposes `window.dive` (`debug.step`, `debug.warp`, `debug.gl`) in production too.
- **Measured** (production build, Intel UHD, 1920x1080): 64-96 fps; 549 KB transferred for the
  whole page. Real phone NOT measured. Pass bar: sailing in 3 s on 4G, 30 fps or better.

## Session — /dive after the owner's first phone test (2026-12-27, branch `unfinished-game`)
- Phone verdict: smooth. Load felt like 3-5 s, goals and controls were unclear, page scroll broke the illusion.
- **`Loader.tsx`:** in the first HTML, CSS transform/opacity only, so it moves before scripts arrive and while the
  world is being built. `createDive` renders one frame before returning, so shaders compile behind it.
- **The page never scrolls on `/dive`** (`.stage` is `position: fixed`). Scroll mode is a virtual scroll in
  `engine.ts` (`scrollGoal`, wheel / swipe / keys). Do not go back to page scroll: it slides the phone's address bar.
- **First-timer cues:** demo hand (`coach`), finger ring + dotted line (`tether`), gold trail (`NG` points) and a
  name label (`tag`) on the next light. A quick tap means "go there" (`goal`). They replace the old arrow.
- **Look around** (hero and ending): drag turns, wheel / pinch zooms toward the pointer (`orb3`, `zoomAt`).
  All four sides now have rock layers, an inner water wall and an outer glass pane; culling picks which is seen.
- **Side edges hidden while diving:** `lo`/`hi` in `tick` limit the camera by where the outer view rays cross the
  front face; `REACH` in `sim.ts` stops the sub short of them (and of the side panel).
- **Waves** are one swell family rolling into the island corner. GLSL `wave` and `waveAt` in `shaders.ts` MUST match.
  Island has a flat shelf at ~0.3 so the house stays dry with physics off. Boats, gulls, lighthouse beam added.
- Share Sea button removed; `?sea=` still works for testing. `window.dive.debug.cam` added.

## Session — /dive passed the phone test; sound, sun, fossils, panning (2026-12-27, branch `unfinished-game`)
- **Sound (`sound.ts`):** sea loop is 9 s with its tail blended into its head (the old one faded to silence every 4 s);
  engine hum has overtones (it was 52-78 Hz, silent on phones); whale calls while diving; gulls and brighter surf on the
  pink ending. RULE: anything below ~200 Hz needs harmonics above it. `dive.debug.sound.tap()` measures the output.
- **Sun and rays:** a visible sun (`uSunPos`), three drifting clouds (`uCl`) and `gap()` in `shaders.ts`. Rays
  (`rayMaterial`) start at the sun and are lit only where a cloud is not in the way; the sea's cloud shadows use the same
  function. Moving clouds move the rays by themselves. `CLOUD_Y` must stay below the sun.
- **`fossils.ts`:** skeletons, shells, crystals and an old controller in all four cut faces. `buried()` checks each one
  fits inside the rock; run it after moving any.
- **Pan:** middle-mouse drag, two-finger drag, or shift + arrows (`pan` in `engine.ts`).
- **`Kit.tube` was wound inside-out** (coral, kelp, everything): fixed.

## Session — /dive: evening ending, mountain, five submarine candidates (2026-12-27, branch `unfinished-game`)
- **Sun, glow and shafts exist only at the pink ending** (`uDawn`). Supersedes the "Sun and rays" note above: `gap()`,
  `uCl`, `CLOUD_Y` and `rayMaterial` are gone. The sun (`SUNSET` in `engine.ts`) sinks behind the mountain; rays are faint
  streaks in `haloMaterial`; `shaftMaterial` is four soft underwater shafts. Clouds (`CLOUDS`) are scenery only.
- **Mountain** = `PEAK` in `sim.ts` (part of `ground()`). `PLOTS` level the ground under a building; the lighthouse
  used to stand on a slope with half its base in the air. RULE: anything built on the island needs a plot or a stone base.
- **Fossils:** 9 pieces in 4 loose groups, broken, half sunk in the rock. The owner found 18 evenly spaced ones too much.
- **Sound master** 0.65 -> 0.49 (owner: about three quarters).

## Session — /dive: the lion collector submarine (2026-12-27, branch `unfinished-game`)
- **Submarine chosen:** salvage rig + the logo's lion (`submarine.ts`; replaces `subs.ts` and the `?pick` / `?sub` chooser,
  both gone). Hull, two arms, two jaws and a drill are separate meshes; the arms are animated in `engine.ts` (`arms`):
  the claw opens near a light and snaps shut on pickup, the drill spins with speed. `Loader.tsx` draws the same sub.
- **Rays** are one ribbon each from the sun's disc through the surface to the deep (`rayMaterial`, `RAYS` = where they
  enter the sea). Replaces `shaftMaterial` and the fan in `haloMaterial`. If `SUNSET`, `PEAK` or `RAYS` move, check that no
  ray passes through land. The sky near the sun must stay below full red, or the disc vanishes into a white blob.
- **House** has its own entry in `PLOTS` (`HOUSE` in `sim.ts`), clear of the mountain.
- **Second pass (same day, after the owner's review):** the hull is now one teardrop (`radius(x)` in `submarine.ts`, widest
  38% back). Anything on it goes through `skin()` (lies on the hull) or is faired and swept aft; the lion is mane scales,
  low ears, a muzzle, eyes that are the two headlights (`EYE`, one beam each) and a tufted top fin. No crown, no separate head.
- **Claw bug:** the second jaw is turned over with `rotation.x = pi`, which already mirrors it, so BOTH jaws take the same
  `rotation.z`. Opposite signs made them tilt together and the claw never opened. `dive.debug.arms()` reads the state.

## Session — /dive: one scale for the whole cube, a proper "Ship it" moment (2026-12-27, branch `unfinished-game`)
- **SCALE RULE (`sim.ts` header):** 1 unit = 9.2 m, the depth gauge's own number. Lighthouse 1.5, mountain 3.4, house 0.55,
  trees 0.3-0.65, boats 0.45, sub 0.57 in play. Exceptions on purpose: the arcade machine and the poster's sub (0.86).
  Many small trees are what make the mountain read as big. Mountain fills the back corner; lighthouse and house swapped sides.
- **Shipping (`SHIP`, `shipT` in `engine.ts`):** catch -> hover beside the machine -> light flies in -> dark glass
  (`buildOffGlass`) goes, screen on -> camera leaves at 3.1 s. The machine is OFF until then. `CABINET` in `sim.ts` moves it all.
- **Lighthouse beam** is cut at the first ground it meets (`beamK`); it used to shine through the mountain.
- **Footpath:** `WAY` / `PATH` in `sim.ts` joins the house door, jetty and lighthouse door. `ground()` cuts a ledge for it and
  `footpath()` in `world.ts` lays the ribbon and lamps. Move a building and its end of `WAY` must move too; `sim.check.mjs` fails if not.

## Session — Site restyle; the dive gets a star and a story (2026-12-28, branch `unfinished-game`)
- **The dive is Home (`/`)**; `/dive` redirects there (307, temporary on purpose). Every other page is violet and gold clay on a still
  background, no 3D (`globals.css` tokens, `shared/ui/PageHead.tsx`). Light/dark exists on tutorials only: `.reading` +
  `html[data-reading]`, key `uvi-reading`. The old 3D world (`src/scene`) is unused but NOT deleted: wait for the owner's phone pass.
- **SCALE RULE REPLACED: size by importance, not metres** (`sim.ts` header). Star = gold sub (`HERO.scale` 1.3), landmark = lighthouse
  (`LH` 0.95, taller than the mountain), goal = arcade machine (`CABINET.s` 0.95), everything else smaller. The "1 unit = 9.2 m" pass
  made the scene believable and gave the eye nothing to land on.
- **Story: bring the light back.** Lighthouse and machine are dark (`buildOffLamp`, `buildOffGlass`) until the game is shipped; the lamp comes
  on as the camera pulls out to the pink ending (`lit` in `engine.ts`). The Light switch on the ending puts it out again.
- **The whale is strictly a humpback** (owner's photos, `buildWhale` in giants.ts): one skin from the `HUMPBACK` profile table; put
  details on it with `onWhale()`. The fluke is ONE blade tip to tip. No blue-whale or orca traits.
- **Hammerhead** circles the arcade machine on the sea floor (`GUARD` in sim.ts is its round; `reef()` keeps growth low along it).
  It must stay below the machine's screen. `blade()` in giants.ts makes any flat tip-to-tip part (fluke, hammer head).
- **Drowned city (`city.ts`, layout in `RUINS` / `WELLS` / `KOLAM_AT` in sim.ts):** inspired by Poompuhar, NEVER named or explained on
  screen (owner's rule: if a detail needs explaining, cut it; no gods, shrines or temple towers).
  RULE: above the sea everything is whole; below it only living things are whole, everything people made is broken but readable
  (arcade machine too: cracked, rusted, still running). NO FIRE under water: the light is small sea creatures in the old clay lamps.
  It wakes through a part's glow number: 2 lamp creatures (`uCity`, Light), 2.5 market and 3+t kolam stretch (`uShip`, shipped).
  Ruins stand on `floor(x, z)`, the ground under each part: ledges slope, and a wall built flat hung in the water.
- **`words.ts`:** the owner's own handwriting traced from a photo, one word per stone. Worn on purpose: never retype or tidy it.
- **Nothing broken may look stamped out (owner's rule):** every stone has its own outline, lean and depth (`STONES`), the kolam floor cracks
  along wandering lines (`court`, `snap`) and never along a grid. After moving a stone, look at it: a cliff can cover its word.
- **Physics layer is gravity:** clay jars (`JARS`) hang frozen in the grey world and all fall when it is picked up (`shove`, `quake`);
  wood floats, plants only sway with `uPhys`. Keep jar landings off the kolam (sim.check.mjs tests it).
- **Gold means "you can use this"**: sub, lights, machine only. Roofs and lighthouse bands are red (`PAL.red`, `PAL.tiles`).
- **`uCalm`** (shaders.ts) cools and dims reef and rock on the poster only. `Kit.prop({ star: true })` (mode 2) opts a prop out.
- **`giants.ts` + `whale.ts`:** humpback and great white. The whale picks breach / blow / look at random with uneven cruising between; add a
  move by adding marks to `MOVES`. Shapes face +x: a fin on the +z side needs a NEGATIVE yaw to sweep back (first version was reversed).
  Both bodies BEND in the vertex shader (`flex`, `#ifdef BEND` in shaders.ts): spine curvature is read from the path they swim (`curve` in
  engine.ts), plus a wave to the tail. The whale is a mammal: it arches up/down only (0.3, 0.72 in the
  leap) and turns by rolling its back into the turn (`bank`). Side-to-side bending is the shark's. Outside the leap its climb angle is capped (`steep`), or it tips past
  vertical and rolls over. `new Vector4()` starts with w = 1: that wagged the whale's tail
  sideways for five rounds before it was found. Their grey boxes stay stiff.
  Its water is x 1.35..2.65, z -2.3..0.1: keep boats and props out. `sim.check.mjs` runs ten minutes of it.
- **Look frozen 2026-12-28** by the owner; the stills (`public/art`, `public/dive`, `opengraph-image.jpg`) were retaken then. They are captures of the
  scene: any later change to it means retaking them. Take all shots in one go, without awaiting between them, or the whale swims on.
- **Site copy never says "unfinished"** (owner: it reads as negative). Headline: "Bring the light back"; the ending answers "The light is back".
- **Gemini key in `.env.local` is rejected by Google** (400 "API key not valid"), so Leo, Idea Forge and Tidy up run on their offline replies.
- **Loader = real progress (`Loader.tsx`, `STEPS` in engine.ts):** `createDive` is async and pauses between build stages; each pause paints more of the
  grey submarine. It used to be one long task (893 ms on the laptop, far longer on a phone) and the owner saw it as "stuck". RULE: new heavy
  start-up work gets its own `await step()` and bumps `STEPS`. Check with a `longtask` PerformanceObserver.
- **Text over the 3D needs its own solid backing** (`.lookHint`): the block can be turned and zoomed under any part of the screen.

## Session — v0.1 archive, "The path here", improvement list (2026-12-28, branch `unfinished-game`)
- **`IMPROVEMENTS.md` is the live to-do list** (owner asked for it). Tick items as they ship. `TODO.md` and `ROADMAP.md` belong to v0.1.
- **v0.1** = tag `v0.1` (exact old site) + branch `archive/v0.1` (noindex; form, AI, counting and the private invitation removed). Its `ARCHIVE.md`
  says how to put it online: a second Vercel project with no env vars. Then set `ARCHIVE_URL` in `features/path/PathView.tsx`.
- **`/path`** (`features/path/PathView.tsx`) = every version with what was learned. New version = one entry in `STEPS` + one picture in `public/path/`.
  Linked from the footer only. Lessons must be things that really happened.
- **Never copy `public/i/` (a private invitation) anywhere.** The live site must keep serving it.
- **The old 3D world is gone from this branch** (2026-12-28): `src/scene`, `src/animation`, the old home sections, `public/models`, `tools`, R3F, drei,
  postprocessing, gsap and lenis. Everything above about ArchipelagoScene, the ocean, storm, dusk/dawn themes and `SceneEnvironment` describes v0.1
  only: read it with `git show v0.1:<path>`. Do not follow it here.
- **`dive/funnel.ts`** records each dive stage as a page view (`/dive/start-sail`, `/dive/1-physics` ... `/dive/end`), once per page load. Page views,
  because Vercel takes custom events only on paid plans.

## Session — AI route locked, launch set for 1 January 2027 (2026-12-28, branch `unfinished-game`)
- **The server owns every AI prompt** (`api/leo/route.ts`, `content/data/leo-prompt.ts`). The route used to take Leo's instructions from the browser, so
  anyone could use the Gemini key for anything. Never accept a `system` from the client again. Keep the facts in `leo-prompt.ts` true when content changes.
- Idea generator: weekend-sized games only, five fixed lines (`TITLE`, `PITCH`, `YOU DO`, `TWIST`, `BUILD FIRST`) that `IdeaForge.tsx` parses. Change both together.
- Footer year is typed in (2027), not calculated: pages are prebuilt, so a calculated year freezes at build and can disagree with the visitor's clock.
- The laptop's `GEMINI_API_KEY` is rejected by Google; Vercel's works. Test AI wording on the preview.
- Contact form stops sending when EmailJS loses its email account: reconnect it under Email Services (happened 2026-12-28).
- **Credits rule (owner, 2026-12-28):** games made at a studio are team work. Name the studio (`credits` in `games.ts`), say only what Bhuvanesh's part was,
  never "solo" and never as UV Interactives games. This replaces every older "never imply authorship" note about Guess In 10 above.

## Session — MergeVerse arcade (2026-12-28, branch `unfinished-game`)
- **`/arcade`** = a 60-second web cut of the owner's Unity game MergeVerse (`D:\uvi\Unity\MergeVerse`). Owner passed the feel on their phone. Opened from
  the lit machine at the ending (`machine` and `els.play` in engine.ts), the ending's text link, and its card on Games. No physics library, no new dependency.
- **`/?end`** opens the dive at its ending. `toArcade` in Dive.tsx writes it into the history, so Back returns to "Work with me" and not the poster.
- Never run two dev servers in this folder: they overwrite each other's `.next` and pages answer 500.
- **`src/arcade/sim.ts`** = rules and circle physics; numbers come from `Wildlife.asset` and `BoardController.cs`. Check: `node src/arcade/sim.check.mjs`
  (also simulates careless to expert players). Drops grow with the biggest animal (`shift`), or nobody passes a Bear in 60 seconds.
- GOTCHA: apply warm-start impulses only after ALL contacts are measured, or resting animals read as landing and bounce for ever.
- Art `public/arcade/*.webp` is made from the Unity sprites (`b` = second expression). The rhino is a web re-render with its eyes clear of the horn;
  the Unity project still has the old one.
- A page in a hidden Browser pane runs its clock slowly: show the pane before judging the game's speed.

## Session — The dive answers back (2026-12-28, branch `unfinished-game`)
- **Claw** (`snapT` in engine.ts): shut in 0.05 s, one bounce, the arm punches forward. **`buzz()`** = phone vibration; Android only, off under reduced motion.
- **Fish** keep an offset from their fixed circles (`ox..vz`), so an undisturbed school is exactly where it always was. They are pushed SIDEWAYS out of the
  sub's path: pushed straight away they pile up ahead of it. A parked sub scares nobody.
- **Whale** (`notice`): comes up beside the sub at x 1.95, never toward the sub itself (that put it behind the sub and inside the rock). It has its own clock,
  `notice.time`, because it slows down to look; use that, not `t`, for anything about the whale's path.
  It picks above or below the sub ONCE per visit and follows at a capped speed: choosing every frame teleported it (62 units/s) when the sub crossed the line.
- To judge fast motion: step the engine with `dive.debug.step(1/60)` and draw frames into one contact sheet.
- Fonts are files in `src/fonts` (next/font/local). Do not go back to next/font/google: it downloads at every build.
- **Order of the lights (owner, 2026-12-28): physics, art, SOUND, LIGHT, juice, ship it.** Replaces "light, sound" everywhere above. Sound comes first so the
  whale is heard in the dark. `LAYERS` in sim.ts is the one order; engine.ts asks by name (`on('light')`). A new order also means `STOPS` (copy.ts), `WORDS`
  (words.ts, one carved stone per light) and the texts in leo-prompt.ts, GamesView and PathView. Do not put art first: the grey world is the lesson.
- **Returning visitors** (`readDive` / `saveDive` in store.ts, localStorage `uvi-dive`): lights found, sail or scroll, and whether they ever finished. The poster then
  offers Continue / Start over, or Dive again / Skip to the ending. The sixth light is saved only at the ending. `funnel.ts` does not re-count the lights they already had.
- **Load time (2026-12-28), fresh headless Chrome, 9 Mbps / 85 ms / CPU 4x slower: 4.3 s -> 2.75 s, 983 KB -> 433 KB.** `src/app/icon.png` was 7480 px (573 KB) and
  decoding it froze the main thread for 1 s: keep it at 192 px. `Preload3D` in Dive.tsx puts the 3D chunks in the HTML; it must stay a `next/dynamic` inside a client
  component. A freeze that a CPU profile calls "(program)" is the browser's own work: take a devtools.timeline trace, not another profile.
- **Sound setting:** one key, `uvi-sound`, read and saved through `shared/ui/ClickSound.tsx` (dive, arcade, buttons, footer switch). One listener gives every link, button and
  menu its sound; `data-quiet` on a parent silences it. The dive is quiet until the Sound light on purpose: that silence is the lesson.
- **Hidden things** (`hidden`, `hide()` in engine.ts): each dive hides the bottle at one of `BOTTLES` (sim.ts; sim.check.mjs proves they are reachable and off the route) and sends 1-3
  turtles across once. Notes are `NOTES` in copy.ts, shown in order. Never hint at them on screen. Scroll mode has no bottle: it cannot be reached there.
- **Keyboard:** when a pressed button leaves the page, focus must be put somewhere (`helm` when a dive starts, the ending's heading, Leo's field). "Take me to the next light" is
  invisible until focused and calls `next()`: with it the whole dive works with Tab and Enter only. Escape closes the menus and Leo and returns focus to their button.

## Session — Water, moods, toys, music, ocean pages, camera move, clip (2026-12-28, branch `unfinished-game`)
- Tag `launch-ready` (4ae1b96, local) = the version before all of this. If something here is not good by launch day, ship that one.
- **Water from above** (`topMaterial` in shaders.ts): see-through at steep angles only, `byTop()` hides things by depth. `uTouch` = the rings round boats and jetty posts, `uSplash` = the whale's.
- **Moods:** `MOODS` / `moodAt` in engine.ts, `uTint` and `uLonely`. Between Art and Light the fish leave and only a small pool round the sub is lit.
- **Toys:** `TOYS` in copy.ts, one slider per light on its card, `api.toy(v)`. 0.5 is the game as designed; the toy resets with the next light.
- **`music.ts`** is a score typed note by note. No generated audio (owner's rule). Each light adds one instrument; the ending's switches mute them. Bass and drum need overtones or phones play nothing.
- **`shared/ui/Sea.tsx`** = the ocean behind Games, Dev Lab, Contact and The path here: CSS only, no 3D. The animals in `public/sea` are cut out of the dive's scene and mixed 60-74% into the water colour, so cream
  text over them keeps 4.9:1 contrast or better. A new animal needs the same treatment. Whatever lives in the block should also swim here, and the other way round (owner).
- **`fly()` in Dive.tsx + `leave()` in engine.ts:** plain clicks on Games / Dev Lab / Contact fly the camera to the machine / lighthouse / house, and a wave in the next page's own violet covers the change. Modified
  clicks, reduced motion and the no-3D fallback use the plain link.
- **Turtles** (`hidden`): always crossing while the block is seen from outside (`calm3`), every 10-20 s in a dive.
- **Pictures and clip:** stop the page's clock (`requestAnimationFrame = () => 0`), then `dive.debug.step(1/60)` per frame and read the canvas. For sound, log every `dive.debug.sound` call with its time and replay the log
  into an `OfflineAudioContext`. `clip/` is git-excluded.

## Session — Animals, reef, wreck and submarine from the owner's photos; speed pass (2026-12-28, branch `unfinished-game`)
- **Submarine (`submarine.ts`) replaces the lion one everywhere above.** Built like real two-seaters: glass bubble (`buildGlass`, own `glassMaterial`), bolted collar, shell = `SHELL` stations (`onShell`
  puts anything on it, `stripe` lays a sharp-edged band), four turning thrusters (`SCREWS`), skids, lamps under the chin. The glass is FROSTED with a warm glow and no seats: the sub drives itself (owner). Its age, and the arcade machine's, is MODELLED: rust patches (`RUST`, `ragged`), riveted plates, `grime()` in the vertex colours; "a little older", so keep both mostly gold. RULE (owner): performance first. A noise pattern in the shaders looked richer but added 0.3 s to the first load on a phone, so it was dropped; do not bring it back. Claw, drill and their hinge points work as before. After any change retake: `public/art/{sub,half,grey}.webp`,
  `public/dive`, `public/path/dive.webp`, `opengraph-image.jpg`, the clip, and the drawing in `Loader.tsx`.
- **One real species each:** tiger shark (bars kept faint: owner), great hammerhead, olive sea turtle (`giants.ts`); golden angelfish, sweetlips, bannerfish, white-spotted and blue glowing jellyfish (`fish.ts`); nine corals in patches (`coral.ts`).
  Fish bend and jellies pulse in the vertex shader through `aSwim` (`SHOAL`, `JELLY`). Nothing alive may be stiff.
- **Fossils** (`fossils.ts`): walking fish, bird, sea lizard, ammonites, trilobites and the game controller. No gems (owner). **Wreck** (`shipwreck.ts`, place and keep-clear circles = `SHIP` in sim.ts) lies under the whale: keep it below y -3.5.
- **Haze** is in `WORLD_FRAG`: clear for the first two units, then drifting banks. On the pages it is `.sea-mist` (gradients; never `filter: blur`).
- **Speed rules.** `Kit` shares corners and writes into number buffers. `slice()` cuts the world into slabs of depth and `scene.onBeforeRender` hides the ones out of view; a prop is never split. The backdrop is drawn AFTER solid things. Reef is a
  generator so the loader keeps moving; `STEPS` in engine.ts must equal the number of `step()` calls (16). `step()` only moves the loader; the pauses come from `dive/calm.ts`: long builders are generators, and every `yield` is a spot where the page may take a turn (after 8 ms of work). A new builder over ~5 ms on a PC needs yields. Measured 30 Dec 2026, 390x844, 4G, CPU 4x slower: main thread blocked 953 -> 215 ms, load time about the same, all 67 meshes identical. What is left is React and three.js starting up and the first GPU frame. Rewriting the builder? Compare every number of the geometry before and after.
- Measured side by side (Intel UHD, 1920x1080, production): before the new animals 50-56 fps in the dive, now 56-65. Load on a throttled phone profile about 3.6 s, same as before.
- **Sand is never one colour (owner):** `sandAt` in world.ts grades it by depth (`SAND`), distance from land (rubble at a cliff's foot, blue silt far out) and drifts, baked into the vertex colours. On the pages it is one long
  `.sea-floor` twice the page's width; `<Sea out="near" | "deep">` picks the stretch, and `.sea-foot` (the footer) uses the same colours: change both together.
- **Page animals are the dive's real 3D models** (`shared/ui/shoal.ts`, one see-through canvas that stays in the window, fetched after the page is ready). Flat pictures were tried three times and the owner rejected each: no depth. Do not go back.
  `shared/ui/life.ts` = behaviour in 3D: own speeds, tail beats matched to speed, schools that flee sharks, jellyfish moved only by the bell. Check: `node src/shared/ui/life.check.mjs`. Haze is the canvas's own see-through edge, so it always matches the page.
  The shader caps brightness so cream text over an animal stays readable: keep that line. Corals are still flat sheets with a table of pieces in Swim.tsx. In the cube, corals sway through `sway` in coral.ts.
- **Sound:** two switches, music and effects (`uvi-music`, `uvi-sound`), music fades between pages, `MUSIC` 0.96.
- **Sharpness:** `govern()` in engine.ts raises the dive's resolution while the frame rate holds and climbs back after a slow moment (it used to stay low for good, and small animals fell apart into pixels). Markings on animals go through `coat()` in giants.ts: hard edges, rows that follow the marking, never one point wide. Colours are `centroid` varyings: keep that.
- **Link card:** no tag lets WhatsApp choose between a wide and a square picture; it crops the middle of the one it gets. So the middle 630x630 of `opengraph-image.jpg` must look complete by itself: the sea in the middle, words outside it (left of x 285 or right of x 915).
- **Looking around the block:** turned or zoomed, the words fade, the buttons glide to a dock at the bottom centre (`dock` in Dive.tsx, `--dx`/`--dy`) with a reset button, and on wide screens the block slides to centre stage (`centre` in engine.ts; held still while zoomed). RULE: never fade part of a layout and leave the rest where it was: it reads as broken.
- **Small screens (2026-12-28, after launch):** nothing may sit on the game or the text for good. The hint card folds to one line (`fold` in Dive.tsx) 6 s after a light, never while it is being used; a tap opens it again. `--bar` in globals.css is the menu bar's height (80 / 62 / 54 px):
  pages, the lesson bar and heading links all follow it. Leo's button steps aside while reading down (`.leo-btn[data-away]`). Check every UI change at 320x570, 390x844, 740x360 and 768x1024 as well as desktop: opened states too (card, Leo, menu, ending).
- **No dead ends (2026-12-28):** real non-technical visitors finished the dive, tapped the gold Play label, and thought the site was one mini game on repeat. So: every screen ends with ways on. `shared/ways.ts` holds the words (`WAYS` = plain-language buttons, `NAV` = the menu); the ending, the arcade result, `NextUp` at the foot of
  each page, the 404 and the no-3D page all use it. One gold button per screen, and it is the way on (the Play label is cream for that reason). The menu button says "Menu"; an icon alone was not recognised. The arcade ignores clicks for 0.7 s after time is up (`endedAt`), or the last frantic tap presses a link.

## Session — Home opens on the studio room (2026-12-31, branch `studio-room`)
- **Why:** the ocean alone read as an ocean brand. The first frame must say "3D game developer" with no click, scroll or animation: a cut-open studio with code on the
  screens and the real ocean block coming out of the monitor, half still grey boxes. Headline (owner): "Playable worlds, built with code and craft." Never "I build...".
- **`src/dive/room.ts`** loads `public/room/` (packed mesh + one picture holding all the baked light). The room stands round the REAL block, in block units, in the same scene and
  camera, so Start is one unbroken move. `?end` skips the room. If the room fails to load, the old ocean opening is used.
- **Changing the room:** scripts in `art/styleframes/studio-source/blender/`; edit `room.py`, then `all.sh` (about 1 minute, Blender + GPU). It deletes faces the visitor can never see, judged
  from the orbit limits in `indoors()` (engine.ts): widen the orbit and the room must be baked again, or holes appear. Then retake `public/dive/studio.jpg` and `studio-m.jpg` (the no-3D picture).
- Not in the room, by the owner's choice: a play-button award (reads as "YouTuber"), the bike, toys, windows.
- Pictures go through `createImageBitmap` + `gl.initTexture`, one at a time: TextureLoader froze a slow phone for 0.4 s.
- Measured (390x844, 9 Mbps, CPU 4x slower, production, 3 runs): first picture 3.6-3.9 s -> 2.1 s, everything ready about the same (3.5 s), download 460 -> 1257 KB. Real phone NOT measured.
- **The block comes out of the monitor** (`emerge` in room.ts, `born` in engine.ts): the block never moves, because its shaders think in world positions; the room and the camera get the
  opposite transform. `dive.debug.rise()` replays it. No flash (owner disliked it).
- **The rock is broken, the water is square** (`broken` in sim.ts, `inland` + the underside in world.ts): corners chewed off and sides leaning in on all four sides, ending in a short, chunky, ragged underside, a
  nod to HBX World. Owner: short and thick near the water, no long spike. Water walls end at the sea floor; no sea is drawn under dry land. Fossils read the rock's slope and lie on it.
- **The person** (`head()` in man.py): hair and beard are solid shells plus combed locks, from the owner's selfies; never go back to loose strands over a painted scalp (read as bald patches).
  Zoom in the room stops at 1.6x so nobody gets close to the face (`zoomAt`).
- **Portal** (2027-01-01): `born` runs -0.25..1. White noise, then a ring on the glass (`gate` in room.ts) that ONLY ever grows (owner: never shrinks). `emerge` sets the ring's size and
  place from the block itself, as the camera sees it, and times the glow by the block's size (`k`): never give the ring its own clock again (owner saw them drift apart). The block's charge is `gate()` in shaders.ts
  (`uGateOn`, `uGatePeel`), off once it is out. It is in the whole world's shader: keep noise out of it.
- **Water haze** belongs to the inside only: the outside of the rock and its fossils are built with `k.dry = true` (kit.ts, glow -1), or the back of the mountain turns blue.
- **Left alone** 4 s (8 s when zoomed), the view glides home and the words and buttons come back (`lookT`, `resting` in engine.ts).
- **Back button:** the dive pushes `{ dive: true }` into the history (Dive.tsx); Back and the logo both end in `home()`. A visit opened at `?end` has no room loaded, so going home reloads the page.
- **Link preview** (`opengraph-image.jpg`) is a capture of the room at 1200x630 with camera zoom 0.94, so the room fits the middle 630x630 that WhatsApp crops to.

## Session — Two 1440p wallpapers (2027-01-01)
- `wallpaper/` is in `.git/info/exclude`; only these are committed (use `git add -f`): `uvi-studio-1440p.png` (the studio room, captured from the live scene),
  `uvi-name-ocean-1440p.png` ("UV" as letter-shaped ocean tanks over INTERACTIVES, Blender Cycles) and the source of the second, `uv-ocean-source/`.
- Re-render, from `wallpaper/uv-ocean-source/`: `bash go.sh NAME pc=100 spp=110` (about 40 s on an RTX 4050; `pc=45` for a quick look; `az`, `el`, `dist`, `tz` move the camera).
- `node exp.mjs` there rebuilds `m/*.bin` from `src/dive`. Run it after a model changes, then render again. It is also the way to use any of the site's models in Blender.

## Session — The studio room centred on phones (2027-01-02)
- **`frame(w, h)` in `room.ts`:** on tall windows the whole room is fitted in the space between the headline and the hint. It is computed from the sizes of `.hero` in
  `dive.module.css`: change both together. The old fixed offsets cut off the right wall on phones and put the room over "Welcome back" on small ones.
- `studio-m.jpg` (the no-3D picture, now used on every window narrower than 5:4) was retaken: canvas at 400x900, sides extended by 50 px each so narrow phones do not crop the room.
- Wide windows up to 520 px high (phones on their side) or under 1000 px wide: `frame` starts the room right of the words and below the menu bar, and makes it smaller when needed. The 290 / 236 px there is the width of the button row.
- Low and medium tiers draw at most ~60-72 fps (`loop` in engine.ts): a 120 Hz phone was drawing 120. Not measured on a real phone.
- Tried and removed: preloading `/room/*` in the HTML. First picture unchanged (2.0 s), ocean ready 0.7 s later, because it takes bandwidth from the 3D code.
