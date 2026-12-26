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
const ELEVATION = 0.5;     // height gained per unit of distance (~27° looking down)
const R_MIN = 78;          // wide screens: limited by height, so this is the floor
const R_MAX = 165;         // tall phones: capped, or the islands sink into the fog
const R_PER_ASPECT = 104;  // narrow screens: R = this / (width / height)
/** How far the camera pulls back as the page scrolls through the hero. */
const SCROLL_PULLBACK = 1.12;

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
const LOOK_LIFT = 0.16;    // target height gained per unit of distance
export function targetFromR(R: number): [number, number, number] {
  return [CENTER[0], CENTER[1] + LOOK_LIFT * R, CENTER[2]];
}

/** Camera position at the top of the page. */
export function zoomPosFromR(R: number): [number, number, number] {
  return posAt(R);
}

/** Camera position once the hero has scrolled away (pulled back a little). */
export function basePosFromR(R: number): [number, number, number] {
  return posAt(R * SCROLL_PULLBACK);
}

/**
 * Extra fog distance for far cameras. The fog is tuned for a camera ~125 units
 * out; a phone sits up to 165 out and would see mostly fog without this.
 */
export function fogPush(width: number, height: number): number {
  return Math.max(0, responsiveR(width, height) - 125);
}

export const ARCH_ORBIT = {
  H: posAt(R_MIN)[1],
  R: R_MIN,
  center: CENTER,
  fov: 52,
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
