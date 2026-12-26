import type { ThemeName } from '@/scene/theme/themeStore';

/**
 * Art-directed colour grade per theme.
 *   dawn = golden sunrise
 *   dusk = storm night (rain, lightning, lit windows — see scene/storm/)
 *
 * bodyDir  — sky-body (sun/moon disc) position in SkyDome. Keep shallow for realism.
 * keyDir   — actual key light position. Decoupled so we can use a steep angle
 *            that properly illuminates rooftops, castle walls, etc.
 * fillDir  — fill light position (front-opposite side from key).
 * rimDir   — rim/back light position.
 */
export interface Grade {
  skyTop: string;
  skyBottom: string;
  bodyDir: [number, number, number];
  bodyColor: string;
  bodyGlow: string;
  bodySize: number;
  fog: { color: string; near: number; far: number };
  ambient: { color: string; intensity: number };
  hemi: { sky: string; ground: string; intensity: number };
  key:  { color: string; intensity: number; dir: [number, number, number] };
  fill: { color: string; intensity: number; dir: [number, number, number] };
  rim:  { color: string; intensity: number; dir: [number, number, number] };
  ocean: { deep: string; shallow: string; sun: string };
  stars: number;
  exposure: number;
}

export const THEME_GRADE: Record<Exclude<ThemeName, 'auto'>, Grade> = {
  dawn: {
    skyTop: '#7fb6dd',
    skyBottom: '#ffdcb6',
    // Sun low on the LEFT of the hero view. why: its glitter path runs from the
    // horizon straight toward the viewer; on the right (was [40, 10, -90]) that
    // path lay under the placards and the Leo bubble. The left is open water.
    bodyDir: [-62, 10, -90],
    bodyColor: '#fff3cf',
    bodyGlow: '#ffcf8a',
    bodySize: 10,
    // a touch paler and closer than plain daylight: morning haze
    fog: { color: '#ffe0c4', near: 85, far: 255 },
    ambient: { color: '#ffe8cc', intensity: 0.1 },
    hemi:    { sky: '#d0e8ff', ground: '#9a7a40', intensity: 0.1 },
    // Key: warm sun, steep angle from upper-right-front — hits roofs & walls
    key:  { color: '#fff4c2', intensity: 1.0, dir: [30, 55, 25] },
    // Fill: softer golden fill from upper-left-front
    fill: { color: '#ffd090', intensity: 0.6, dir: [-30, 35, 40] },
    // Rim: cool sky blue from behind, defines silhouettes
    rim:  { color: '#9ec5ff', intensity: 0.2, dir: [-15, 30, -60] },
    ocean: { deep: '#0c3d54', shallow: '#2f86a6', sun: '#ffe7b3' },
    stars: 0,
    exposure: 1.0,
  },
  // Storm night. Low-key: one cold moonlight from BEHIND the islands (key),
  // a weak fill so fronts are not pure black, deep fog that swallows the horizon.
  // why exposure 1 with small intensities (was 0.2 with intensities of 10): the
  // post-processing composer turns the renderer's exposure off, so the grade
  // must look right without it.
  dusk: {
    skyTop: '#060a18',
    skyBottom: '#222e52',
    // moon: to the right, clear of the centred headline. Its height on screen
    // comes from discElevation (layout.ts), not from y here.
    bodyDir: [62, 7, -100],
    bodyColor: '#aeb9dc',
    bodyGlow: '#4a5a8c',
    bodySize: 9,
    // near/far sized for the hero camera, which sits 85-185 units out
    // why this dark (was #1c2747): the far sea and the low sky both fade to the
    // fog colour. Lighter than the water in front of it, it showed as a flat pale
    // band under the nav bar on wide screens. Keep it close to ocean.deep.
    fog: { color: '#111a35', near: 95, far: 340 },
    ambient: { color: '#7084c0', intensity: 0.14 },
    hemi:    { sky: '#5a6cb0', ground: '#161a30', intensity: 0.5 },
    key:  { color: '#b4c6ff', intensity: 2.2, dir: [-25, 40, -55] },   // moonlight
    fill: { color: '#44589c', intensity: 1.3, dir: [35, 25, 45] },
    rim:  { color: '#8a7ae0', intensity: 0.8, dir: [45, 20, -30] },
    ocean: { deep: '#0a1830', shallow: '#1f4274', sun: '#c4d4ff' },
    stars: 0,
    exposure: 1,
  },
};
