import { useGLTF } from '@react-three/drei';

export const ARCH_MODELS = {
  islands: '/models/archipelago/islands.glb',
  peaks: '/models/archipelago/peaks.glb',
  structures: '/models/archipelago/structures.glb',
  flora: '/models/archipelago/flora.glb',
  dock: '/models/archipelago/dock.glb',
} as const;

export const ARCH_STAGE = {
  ISLANDS: 0,
  PEAKS: 1,
  FLORA: 2,       // vegetation before buildings
  STRUCTURES: 3,
  DOCK: 4,
  BOATS: 5,       // boats + bottle glow
  BEAM: 6,        // lighthouse revolving beam
  PLACARDS: 7,    // landmark overlay cards
} as const;

export const MAX_STAGE = ARCH_STAGE.PLACARDS;

// ─── Hero camera ─────────────────────────────────────────────────────────────
// One look at every screen size: high and wide, the whole archipelago with sea
// around it. The camera always sits on the same ray from the islands (same
// angle); only its distance R changes with the screen's shape.

const CENTER: [number, number, number] = [2.5, 5, 0];
const AZIMUTH = 2.0;       // radians around the islands (front, slightly left)
// why 0.43 (was 0.5): a lower camera looks less steeply down, so the horizon
// and some sky come into the top of the frame and the sun and clouds sit in
// the picture instead of above it.
const ELEVATION = 0.43;    // height gained per unit of distance (~23° looking down)
const R_MIN = 78;          // wide screens: limited by height, so this is the floor
const R_MAX = 165;         // tall phones: capped, or the islands sink into the fog
const R_PER_ASPECT = 104;  // narrow screens: R = this / (width / height)
/**
 * The hero starts closer than R and pulls back past it as the page scrolls, so
 * scrolling reads as the scene dropping away below. R itself (the framing every
 * other number here is tuned for) is passed about a third of the way through.
 */
const HERO_ZOOM = 0.93;   // 0.88 pushed the dock under the footer at 1366x768
const SCROLL_PULLBACK = 1.24;

/** Camera distance for a viewport. 811×977 (the reference shot) → ~125. */
export function responsiveR(width: number, height: number): number {
  if (!width || !height) return R_MIN;
  return Math.min(Math.max(R_PER_ASPECT / (width / height), R_MIN), R_MAX);
}

function posAt(r: number): [number, number, number] {
  return [
    CENTER[0] + Math.cos(AZIMUTH) * r * 0.2,
    CENTER[1] + ELEVATION * r,
    CENTER[2] + Math.sin(AZIMUTH) * r,
  ];
}

/**
 * Where the hero camera looks. Above the islands, not at them: that pushes the
 * islands into the lower part of the screen, clear of the headline and buttons.
 */
const LOOK_LIFT = 0.16;        // target height gained per unit of distance (wide screens)
const LOOK_LIFT_TALL = 0.035;  // squarish and tablet-shaped windows: islands sit higher
const LOOK_LIFT_PHONE = 0.1;   // narrow phones: no Leo panel, keep clear of the sun/moon
/**
 * why it varies: the Leo teaser panel is pinned bottom-right (md and up). On a
 * wide screen the islands sit left of it; on a squarish or portrait window the
 * islands fill the width and the panel covered the dock and lighthouse. Looking
 * lower raises the islands into the empty band under the hero buttons.
 * R stands in for the window shape (R = 104 / aspect, clamped 78..165).
 */
function lookLift(R: number): number {
  const k = (a: number, b: number) => Math.min(1, Math.max(0, (R - a) / (b - a)));
  const tall = LOOK_LIFT + (LOOK_LIFT_TALL - LOOK_LIFT) * k(80, 104);
  return tall + (LOOK_LIFT_PHONE - LOOK_LIFT_TALL) * k(145, 165);
}
export function targetFromR(R: number): [number, number, number] {
  return [CENTER[0], CENTER[1] + lookLift(R) * R, CENTER[2]];
}

/** Camera position at the top of the page. */
export function zoomPosFromR(R: number): [number, number, number] {
  return posAt(R * HERO_ZOOM);
}

/** Camera position once the hero has scrolled away (pulled back a little). */
export function basePosFromR(R: number): [number, number, number] {
  return posAt(R * SCROLL_PULLBACK);
}

/**
 * Sideways camera shift (world x, which is screen-right for the hero camera).
 * why: on wide screens the ship anchors right of the lighthouse, so islands +
 * ship as a group sat right of centre. Moving the camera and its target right
 * moves the whole picture left. Fades out toward square windows, where the
 * ship sits behind the islands instead (same blend as SHIP_WIDE / SHIP_TALL).
 */
const HERO_SHIFT = 8;
export function heroShift(width: number, height: number): number {
  if (!width || !height) return 0;
  return HERO_SHIFT * Math.min(1, Math.max(0, (width / height - 1.25) / (16 / 9 - 1.25)));
}

/**
 * Extra fog distance for far cameras. The fog is tuned for a camera ~125 units
 * out; a phone sits up to 165 out and would see mostly fog without this.
 */
export function fogPush(width: number, height: number): number {
  return Math.max(0, responsiveR(width, height) - 125);
}

/**
 * Turns a sun/moon direction toward the middle of the hero view until it fits
 * the screen's width. why: the grade places the sun/moon for a wide screen; on a
 * portrait phone the view is ~25 degrees wide and they were off-screen.
 * Height (y) and horizontal distance are kept; only the compass angle changes.
 * ponytail: uses the fixed hero view, so on the close-up route cameras the
 * sun/moon is simply wherever this puts it.
 */
export function fitBodyDir(
  dir: [number, number, number],
  width: number,
  height: number,
): [number, number, number] {
  if (!width || !height) return dir;
  // hero view direction on the ground plane (camera -> islands)
  const fx0 = -Math.cos(AZIMUTH) * 0.2, fz0 = -Math.sin(AZIMUTH);
  const fl = Math.hypot(fx0, fz0), fx = fx0 / fl, fz = fz0 / fl;
  const len = Math.hypot(dir[0], dir[2]);
  const a = Math.atan2(fx * dir[2] - fz * dir[0], fx * dir[0] + fz * dir[2]);
  // 0.7 of the half-width keeps the whole disc on screen
  const max = Math.atan(0.7 * Math.tan((ARCH_FOV * Math.PI) / 360) * (width / height));
  const c = Math.max(-max, Math.min(max, a));
  return [(fx * Math.cos(c) - fz * Math.sin(c)) * len, dir[1], (fx * Math.sin(c) + fz * Math.cos(c)) * len];
}

/** Distance from the islands to the far edge of the sea (OCEAN_SIZE / 2). */
const SEA_EDGE = 750;

/**
 * How high to DRAW the sun/moon disc, as an angle above the camera's eye level
 * (radians, negative = below).
 * Wide screens: just above the sea's far edge as that camera sees it, so the
 * disc sits on the horizon at every camera height (a fixed world position put
 * it half under the waterline for high cameras).
 * Tall screens: the hero text fills the upper third and the far sea is all fog,
 * so the disc goes to a fixed height on SCREEN instead, just under the buttons.
 * `pitch` is the camera's own look angle (negative = looking down).
 */
// tall screens: this far down the screen (0 = top). Phones: the buttons end at
// 28% so the disc cannot go higher. Tablets and squarish windows: buttons end
// at about 19%, so the disc sits higher and more sea shows under it.
const DISC_SCREEN_Y_PHONE = 0.35;
const DISC_SCREEN_Y = 0.27;
// Squarish windows count as tall too: since lookLift tilts the camera down for
// them, their real horizon is up behind the nav bar.
const DISC_TALL_FROM = 1.35;
export function discElevation(camY: number, pitch: number, width: number, height: number): number {
  const horizon = -Math.atan(camY / SEA_EDGE) + 0.068;   // more than this and the nav bar covers the disc at 1366x768
  if (!width || !height || width >= height * DISC_TALL_FROM) return horizon;
  const phone = Math.min(1, Math.max(0, (0.75 - width / height) / 0.25));   // 1 at 1:2, 0 from 3:4 up
  const sy = DISC_SCREEN_Y + (DISC_SCREEN_Y_PHONE - DISC_SCREEN_Y) * phone;
  const onScreen = pitch + Math.atan((1 - 2 * sy) * Math.tan((ARCH_FOV * Math.PI) / 360));
  const t = Math.min(1, (DISC_TALL_FROM - width / height) / 0.25);   // blends in between 1.35:1 and 1.1:1
  return horizon + (Math.min(onScreen, horizon) - horizon) * t;
}

const ARCH_FOV = 52;
export const ARCH_ORBIT = {
  H: posAt(R_MIN)[1],
  R: R_MIN,
  center: CENTER,
  fov: ARCH_FOV,
};

export const ARCH_CAMERA = {
  position: posAt(R_MIN),
  target: targetFromR(R_MIN),
  fov: ARCH_ORBIT.fov,
};

// ─────────────────────────────────────────────────────────────────────────────

/** Per-route camera positions for landmark zoom.
 *  ponytail: tune with ?cam&debug — initial values estimated from landmark world coords.
 *  Landmarks: Docks [15,1,13], Lighthouse [29.5,7,-3], Bottle [-11,0,13] */
export const ROUTE_CAMERAS: Record<string, { position: [number, number, number]; lookAt: [number, number, number] }> = {
  '/games':   { position: [12,  10, 36], lookAt: [15,   3, 13]  }, // Docks
  '/lab':     { position: [18,  13, 18], lookAt: [29.5, 7, -3]  }, // Lighthouse
  '/contact': { position: [-8,  10, 34], lookAt: [-11,  2, 13]  }, // Bottle
};

export interface Station {
  position: [number, number, number];
  lookAt: [number, number, number];
}

export const ARCH_STATIONS: Station[] = [
  { position: ARCH_CAMERA.position, lookAt: ARCH_ORBIT.center },
];

export function preloadArchipelago() {
  Object.values(ARCH_MODELS).forEach((u) => useGLTF.preload(u));
}
