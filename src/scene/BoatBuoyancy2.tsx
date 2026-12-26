'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, MeshBasicMaterial, MeshLambertMaterial, type Group } from 'three';
import { waveHeight } from '@/scene/waveMath';
import { buildBoat, buildShip } from '@/scene/storm/shipModels';
import { storm } from '@/scene/storm/stormState';

/**
 * Everything that floats: three small fishing boats at the dock and one big
 * ship coming in from the open sea. All of them ride the same wave maths the
 * ocean shader uses (scene/waveMath.ts).
 *
 * The dock glb still contains the old catamarans; ArchipelagoScene skips them
 * (`BOAT_RE`) and these code-built boats take their berths.
 */

// Berths = where the old catamarans sat (centres of their bounding boxes).
// yaw is rotation about y; 0 = bow toward +z.
const BERTHS: { pos: [number, number, number]; yaw: number }[] = [
  { pos: [12.1, 0, 19.5],  yaw: Math.PI / 2 },
  { pos: [26.45, 0, 12.2], yaw: 0 },
  { pos: [10.25, 0, 15.3], yaw: Math.PI / 2 - 0.55 },
];

const E = 1.5;       // sample spacing for the tilt
const TILT = 0.45;   // how much of the wave slope the hull follows

// Big ship: sails a straight line in toward the lighthouse and stops offshore.
// Start/stop are chosen so the ship stays between the green volcano and the
// DEV LAB placard for the whole run at the hero camera — tune with ?cam&debug.
const SHIP_START: [number, number] = [38, -75];
// Where it drops anchor. Must stay clear of the lighthouse island (centre
// [29.5, -3]) by more than half the ship's length (23 after scaling) — the
// first version stopped 21 away and the bow ran through the lighthouse.
const SHIP_END: [number, number] = [36, -42];
const SHIP_SPEED = 0.1;       // units/second — about 5.5 minutes to arrive
const SHIP_SCALE = 1.35;
// ponytail: on arrival the ship holds position (reads as "at anchor"). If it
// should loop, fade it out in the fog and restart at SHIP_START.

const GLASS_DARK = new Color('#2c3742'); // unlit window by day
const GLASS_LIT = new Color('#ffffff');  // vertex colours show through at night

export function BoatBuoyancy() {
  const boat = useMemo(buildBoat, []);
  const ship = useMemo(buildShip, []);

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
  const travelled = useRef(0);

  const route = useMemo(() => {
    const dx = SHIP_END[0] - SHIP_START[0];
    const dz = SHIP_END[1] - SHIP_START[1];
    const len = Math.hypot(dx, dz);
    return { ux: dx / len, uz: dz / len, max: len, yaw: Math.atan2(dx, dz) };
  }, []);

  useFrame((_, dt) => {
    time.current += dt;
    const t = time.current;
    lightMat.color.copy(GLASS_DARK).lerp(GLASS_LIT, storm.amount);

    boats.current.forEach((g, i) => {
      if (!g) return;
      const [x, , z] = BERTHS[i].pos;
      const h = waveHeight(x, z, t);
      g.position.y = h + 0.05;
      g.rotation.x = Math.atan2(waveHeight(x, z + E, t) - h, E) * TILT;
      g.rotation.z = Math.atan2(waveHeight(x + E, z, t) - h, E) * TILT;
    });

    if (shipRef.current && shipInner.current) {
      travelled.current = Math.min(route.max, travelled.current + dt * SHIP_SPEED);
      const x = SHIP_START[0] + route.ux * travelled.current;
      const z = SHIP_START[1] + route.uz * travelled.current;
      shipRef.current.position.set(x, 0, z);
      // A big hull averages the waves: follow a fraction of the height, and
      // roll/pitch slowly instead of snapping to every crest.
      shipInner.current.position.y = waveHeight(x, z, t) * 0.3;
      shipInner.current.rotation.x = Math.sin(t * 0.45) * 0.018 * (1 + storm.amount);
      shipInner.current.rotation.z = Math.sin(t * 0.31 + 1.3) * 0.03 * (1 + storm.amount);
    }
  });

  return (
    <>
      {BERTHS.map((b, i) => (
        <group key={i} position={b.pos} rotation={[0, b.yaw, 0]}>
          <group ref={(el) => { boats.current[i] = el; }}>
            <mesh geometry={boat.body} material={bodyMat} />
            <mesh geometry={boat.lights} material={lightMat} />
          </group>
        </group>
      ))}

      <group ref={shipRef} position={[SHIP_START[0], 0, SHIP_START[1]]} rotation={[0, route.yaw, 0]}>
        <group ref={shipInner} scale={SHIP_SCALE}>
          <mesh geometry={ship.body} material={bodyMat} />
          <mesh geometry={ship.lights} material={lightMat} />
        </group>
      </group>
    </>
  );
}
