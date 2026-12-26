'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useQualityStore } from '@/scene/quality/qualityStore';
import { useScrollStore } from '@/animation/scrollStore';
import { useCameraStore, openWater } from '@/scene/cameraStore';
import {
  ARCH_CAMERA, ROUTE_CAMERAS,
  responsiveR, basePosFromR, zoomPosFromR, targetFromR, heroShift,
} from '@/scene/archipelago/layout';

// Mouse parallax strength (world units at pointer edge).
const PARALLAX_X = 10;
const PARALLAX_Y = 7.5;
// Lerp speeds
const LERP_HOME   = 0.1;
const LERP_TILT   = 0.1;   // after a page switch: the look drops to the water fast...
const LERP_DRIFT  = 0.03;  // ...while the drone drifts out to the shared open-water spot
const LERP_ZOOM   = 0.12;  // fast punch-in before page switch
const LERP_ARRIVE = 0.035; // the push-in from open water when coming back to Home
const ARRIVE_TIME = 2.5;   // seconds the push-in runs before scroll takes over

/**
 * The open-water shot: the drone hangs where the pulled-back hero camera is
 * and tilts down until the frame holds nothing but sea. It looks at the water
 * this fraction of the way from under itself toward the islands.
 * why tilt and not just pull back: pulling back only makes the islands
 * smaller; they stay in frame behind the content.
 * 0.14 keeps the top edge of the frame ~10 degrees short of the nearest shore.
 */
const WATER_AHEAD = 0.14;

/**
 * Scrolling Home. The content's top edge climbs the screen as you scroll, so
 * the islands are steered to stay in the band between the nav bar and that
 * edge, shrinking (the drone pulls back) as the band narrows, and they leave
 * through the top, under the nav bar. They are never sliced by the content.
 * why steer by screen position and not ease a tilt (tried twice): any fixed
 * tilt curve is right for one window shape only; first the content edge cut
 * the islands, then the nav bar did.
 */
const FAR_PULL = 1.5;   // how far past the old pulled-back position the drone goes
const NAV_BAND = 0.1;   // the nav bar covers this much of the top of the screen
const HALF_TAN = Math.tan((ARCH_CAMERA.fov * Math.PI) / 360);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Module-level scratch — reused every frame, zero allocation in hot path
const DYN_BASE = new Vector3();
const DYN_ZOOM = new Vector3();
const TARGET   = new Vector3(...ARCH_CAMERA.target);
const GOAL     = new Vector3();
const LOOK     = new Vector3();
const WATER    = new Vector3();
const DYN_FAR  = new Vector3();

function waterLook(out: Vector3, from: Vector3) {
  return out.set(from.x + (TARGET.x - from.x) * WATER_AHEAD, 0, from.z + (TARGET.z - from.z) * WATER_AHEAD);
}

/**
 * Narrative camera — the "drone".
 *
 * Shots (priority order):
 *   zoom-in     — page-switch punch: fast move to the destination landmark
 *   open water  — every inner page: only sea in frame, behind the content
 *   home        — drone view of the islands; scrolling pulls back and tilts
 *                 down into the open-water shot as the cards come up
 *
 * It also writes `openWater.amount` (0 islands in frame … 1 only sea), which
 * the ocean, rain and window drops read to calm down behind content, and the
 * `calm` flag the canvas uses to drop resolution and frame rate.
 */
export function NarrativeCamera() {
  const { camera, size } = useThree();
  const reducedMotion = useQualityStore((s) => s.reducedMotion);
  const heroProgress = useScrollStore((s) => s.heroProgress);
  const routeTarget  = useCameraStore((s) => s.routeTarget);
  const zoomPhase    = useCameraStore((s) => s.zoomPhase);

  // Start on the right shot for the page that was loaded: an inner page opened
  // directly begins on open water, with no swing across the islands.
  const R0  = responsiveR(size.width, size.height);
  const startInner = typeof window !== 'undefined' && window.location.pathname !== '/';
  const pos    = useRef(new Vector3(...basePosFromR(R0)));
  const lookAt = useRef(startInner ? waterLook(new Vector3(), pos.current) : TARGET.clone());
  const mouse  = useRef({ x: 0, y: 0 });
  const arrive = useRef(0);
  const wasRoute = useRef(startInner);
  useEffect(() => { if (startInner) openWater.amount = 1; }, [startInner]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useFrame((_, dt) => {
    // Mouse parallax runs on every tier (it costs nothing); only reduced motion stops it.
    const still = reducedMotion;

    // Recompute base/zoom for current viewport every frame — cheap, handles
    // live resize and orientation change with automatic lerp transition.
    const R = responsiveR(size.width, size.height);
    DYN_BASE.set(...basePosFromR(R));
    DYN_ZOOM.set(...zoomPosFromR(R));
    TARGET.set(...targetFromR(R));
    const shift = heroShift(size.width, size.height);
    DYN_BASE.x += shift; DYN_ZOOM.x += shift; TARGET.x += shift;
    DYN_FAR.lerpVectors(DYN_ZOOM, DYN_BASE, FAR_PULL);

    let want = 0; // how much of the frame should be open water

    if (zoomPhase === 'in' && routeTarget && ROUTE_CAMERAS[routeTarget]) {
      // Fast punch-in toward destination landmark before page switch
      const rc = ROUTE_CAMERAS[routeTarget];
      GOAL.set(...rc.position);
      LOOK.set(...rc.lookAt);
      pos.current.lerp(GOAL, LERP_ZOOM);
      lookAt.current.lerp(LOOK, LERP_ZOOM);
    } else if (zoomPhase === 'in') {
      // Fallback: no route camera, punch to scroll zoom position
      pos.current.lerp(DYN_ZOOM, LERP_ZOOM);
      lookAt.current.lerp(TARGET, LERP_ZOOM);
    } else if (routeTarget) {
      // Inner page: open water. Every inner page shares this shot, so moving
      // between them does not move the camera at all.
      want = 1;
      wasRoute.current = true;
      // The look follows the drone's own position, so coming off a landmark
      // shot it tilts straight down to the water in front of it, and the
      // islands never sweep through the frame on the way out.
      pos.current.lerp(DYN_FAR, LERP_DRIFT);
      lookAt.current.lerp(waterLook(WATER, pos.current), LERP_TILT);
    } else {
      // Home. Back from an inner page: a slow push-in from the open water.
      if (wasRoute.current) { wasRoute.current = false; arrive.current = still ? 0 : ARRIVE_TIME; }
      arrive.current = Math.max(0, arrive.current - dt);
      const k = arrive.current > 0 ? LERP_ARRIVE : LERP_HOME;
      const p = heroProgress;
      want = smooth(0.72, 0.9, p);
      GOAL.lerpVectors(DYN_ZOOM, DYN_BASE, p * FAR_PULL);
      const sway = still ? 0 : 1 - 0.7 * p;
      GOAL.x += mouse.current.x * PARALLAX_X * sway;
      GOAL.y += mouse.current.y * PARALLAX_Y * sway;
      // where on screen (0 top .. 1 bottom) the middle of the islands should be:
      // the middle of the free band, then off the top once the band is too thin
      const c = (NAV_BAND + 1 - p) / 2 - 6 * Math.max(0, p - 0.6) ** 2;
      // the camera pitch that puts them there, and the sea point that gives that pitch
      const dx = TARGET.x - GOAL.x, dz = TARGET.z - GOAL.z;
      const D = Math.hypot(dx, dz);
      const pitch = Math.min(1.4, Math.max(0.05, Math.atan2(GOAL.y - 3, D) - Math.atan((2 * c - 1) * HALF_TAN)));
      const ahead = GOAL.y / Math.tan(pitch) / D;
      WATER.set(GOAL.x + dx * ahead, 0, GOAL.z + dz * ahead);
      // the first quarter of the scroll blends from the hero framing into the steering
      LOOK.copy(TARGET).lerp(WATER, smooth(0, 0.25, p));
      pos.current.lerp(GOAL, k);
      lookAt.current.lerp(LOOK, k);
    }

    camera.position.copy(pos.current);
    camera.lookAt(lookAt.current);

    // Eased, so the sea calms and wakes over about a second, never on a cut.
    openWater.amount += (want - openWater.amount) * Math.min(1, dt * 2.5);
    const { calm, setCalm } = useCameraStore.getState();
    if (!calm && openWater.amount > 0.97) setCalm(true);
    else if (calm && openWater.amount < 0.9) setCalm(false);
  });

  return null;
}
