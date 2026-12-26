'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, DoubleSide, MeshBasicMaterial, MeshLambertMaterial, type Group } from 'three';
import { oceanSegments, surfaceHeight } from '@/scene/waveMath';
import { buildBoat, buildShip } from '@/scene/storm/shipModels';
import { storm } from '@/scene/storm/stormState';
import { useQualityStore } from '@/scene/quality/qualityStore';

/**
 * Everything that floats: fishing boats moored round the dock and one big
 * ship offshore. All of them sit on the water surface as it is actually drawn
 * (scene/waveMath.ts → surfaceHeight).
 *
 * The dock glb still contains the old catamarans; ArchipelagoScene skips them
 * (`BOAT_RE`) and these code-built boats replace them.
 */

// Moorings. yaw is rotation about y; 0 = bow toward +z. A boat is 4.6 × 1.7.
// The first three lie alongside the jetty with 0.6-1.5 units of clear water,
// checked against a top-down raster of DG_Pier_Jetty. The old catamaran spots
// overlapped it (2 cm clearance) once the boats got longer.
const BERTHS: { pos: [number, number, number]; yaw: number }[] = [
  { pos: [9.9, 0, 16.5],   yaw: 0.333 },        // along the jetty's west side
  { pos: [14.5, 0, 21.2],  yaw: Math.PI / 2 },  // across the end of the jetty
  { pos: [17.25, 0, 17.8], yaw: 2.28 },         // along the south-east edge
  { pos: [26.45, 0, 12.2], yaw: 0.2 },          // at anchor off the lighthouse
];

const E = 1.2;       // sample spacing for the tilt
const TILT = 0.6;    // how much of the wave slope the hull follows
const FREEBOARD = 0.08; // boats ride this much higher than the exact surface

// ── Big ship ────────────────────────────────────────────────────────────────
// Shown side-on to the hero camera (which looks along -z), bow toward -x, so
// it heads in toward the lighthouse. Where it anchors depends on the screen's
// shape: wide screens have empty sea to the RIGHT of the lighthouse; tall
// screens have it ABOVE (= behind) the islands.
const SHIP_WIDE: [number, number] = [47, -7];    // aspect ≥ 16:9 — right of the lighthouse
const SHIP_TALL: [number, number] = [20, -34];   // aspect ≤ 1    — behind the islands
const SHIP_YAW = -Math.PI / 2;
// World scale: a person here would stand ~0.5 units tall (castle wall 3.5,
// lighthouse 6.4). At 0.65 the ship is 22 long and about as tall as the
// lighthouse — a ~65 m coaster. At 1.1 it was longer than a whole island.
const SHIP_SCALE = 0.65;
const BOAT_SCALE = 0.85;                         // 3.9 long: a ~14 m fishing boat
const SHIP_RUN_IN = 6;       // starts this far out (already in view) and closes in
// On load the ship sails in from off-screen (every other piece of the world
// rises out of the sea; a ship popping into place read as a glitch). It starts
// this far out along its heading and slows as it nears the anchorage.
const SHIP_ENTRY = 70;
const SHIP_ENTRY_RATE = 0.3;   // per second; ~63% of the remaining distance every 3.3 s
const SHIP_SPEED = 0.08;     // units/second — about two minutes to its anchorage
// ponytail: on arrival the ship holds position (reads as "at anchor"). If it
// should loop, fade it out in the fog and restart the run-in.

const GLASS_DARK = new Color('#2c3742'); // unlit window by day
const GLASS_LIT = new Color('#ffffff');  // vertex colours show through at night

export function BoatBuoyancy() {
  const boat = useMemo(buildBoat, []);
  const ship = useMemo(buildShip, []);
  const segments = oceanSegments(useQualityStore((s) => s.tier));
  const size = useThree((s) => s.size);

  const bodyMat = useMemo(
    () => new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    [],
  );
  // why unlit + fog off: these are light sources. Lit materials would go black
  // at night, and fog would hide the ship's lights exactly when they matter.
  const lightMat = useMemo(
    () => new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false, toneMapped: false }),
    [],
  );
  useEffect(() => () => {
    boat.body.dispose(); boat.lights.dispose();
    ship.body.dispose(); ship.lights.dispose();
    bodyMat.dispose(); lightMat.dispose();
  }, [boat, ship, bodyMat, lightMat]);

  const time = useRef(0);
  const boats = useRef<(Group | null)[]>([]);
  const shipRef = useRef<Group>(null);
  const shipInner = useRef<Group>(null);
  const runIn = useRef(SHIP_RUN_IN);
  // reduced motion: no sail-in, the ship is simply there
  const entry = useRef(useQualityStore.getState().reducedMotion ? 0 : SHIP_ENTRY);
  const anchor = useRef<[number, number] | null>(null);

  useFrame((_, dt) => {
    time.current += dt;
    const t = time.current;
    lightMat.color.copy(GLASS_DARK).lerp(GLASS_LIT, storm.amount);

    boats.current.forEach((g, i) => {
      if (!g) return;
      const [x, , z] = BERTHS[i].pos;
      const h = surfaceHeight(x, z, segments);
      g.position.y = h + FREEBOARD;
      // The drawn surface is nearly flat over a boat's length, so most of the
      // motion is a gentle rock of its own, stronger in the storm.
      const rock = 0.03 + 0.05 * storm.amount;
      g.rotation.x = Math.atan2(surfaceHeight(x, z + E, segments) - h, E) * TILT + Math.sin(t * 1.3 + i * 2.1) * rock;
      g.rotation.z = Math.atan2(surfaceHeight(x + E, z, segments) - h, E) * TILT + Math.sin(t * 0.9 + i * 1.3) * rock * 1.4;
    });

    if (shipRef.current && shipInner.current) {
      // 0 = tall screen, 1 = wide screen
      const k = Math.min(1, Math.max(0, (size.width / size.height - 1) / (16 / 9 - 1)));
      const ax = SHIP_TALL[0] + (SHIP_WIDE[0] - SHIP_TALL[0]) * k;
      const az = SHIP_TALL[1] + (SHIP_WIDE[1] - SHIP_TALL[1]) * k;
      // first frame: start at the anchorage; after that glide there, so a
      // window resize moves the ship instead of teleporting it
      if (!anchor.current) anchor.current = [ax, az];
      const ease = Math.min(1, dt * 0.8);
      anchor.current[0] += (ax - anchor.current[0]) * ease;
      anchor.current[1] += (az - anchor.current[1]) * ease;

      runIn.current = Math.max(0, runIn.current - dt * SHIP_SPEED);
      entry.current *= Math.exp(-dt * SHIP_ENTRY_RATE);
      const x = anchor.current[0] + runIn.current + entry.current; // bow points -x, so it closes from +x
      const z = anchor.current[1];
      shipRef.current.position.set(x, 0, z);
      // A big hull averages the waves: follow a fraction of the height, and
      // roll/pitch slowly instead of snapping to every crest.
      shipInner.current.position.y = surfaceHeight(x, z, segments) * 0.3;
      shipInner.current.rotation.x = Math.sin(t * 0.45) * 0.012 * (1 + storm.amount);
      shipInner.current.rotation.z = Math.sin(t * 0.31 + 1.3) * 0.025 * (1 + storm.amount);
    }
  });

  return (
    <>
      {BERTHS.map((b, i) => (
        <group key={i} position={b.pos} rotation={[0, b.yaw, 0]}>
          <group ref={(el) => { boats.current[i] = el; }} scale={BOAT_SCALE}>
            <mesh geometry={boat.body} material={bodyMat} />
            <mesh geometry={boat.lights} material={lightMat} />
          </group>
        </group>
      ))}

      <group ref={shipRef} rotation={[0, SHIP_YAW, 0]}>
        <group ref={shipInner} scale={SHIP_SCALE}>
          <mesh geometry={ship.body} material={bodyMat} />
          <mesh geometry={ship.lights} material={lightMat} />
        </group>
      </group>
    </>
  );
}
