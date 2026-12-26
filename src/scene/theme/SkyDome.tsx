'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import {
  AdditiveBlending,
  BackSide,
  Color,
  ShaderMaterial,
  Vector3,
  type Group,
  type Points,
  type PointsMaterial,
} from 'three';
import { useTheme } from '@/scene/theme/themeStore';
import { THEME_GRADE } from '@/scene/theme/grade';
import { storm } from '@/scene/storm/stormState';

/** Unit direction from the camera to the sun/moon disc as drawn. Written every
 *  frame; read by the dawn sun shafts so they start at the disc. */
export const discDirection = new Vector3(0, 0.1, -1);

const DOME_R = 460;
const BODY_DIST = 400;
const TMP = new Vector3();
const LERP = 1.8;

/** Vertical gradient sky + sun/moon disc + stars, all crossfading by theme. */
export function SkyDome({
  bodyDir,
  discElevation,
}: {
  /** compass direction of the sun/moon (defaults to the grade's) */
  bodyDir?: [number, number, number];
  /** if given: angle of the disc above the camera's eye level, for that camera height */
  discElevation?: (camY: number, pitch: number) => number;
}) {
  const theme = useTheme((s) => s.resolved);

  const domeMat = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new Color(THEME_GRADE.dusk.skyTop) },
          uBottom: { value: new Color(THEME_GRADE.dusk.skyBottom) },
          uStorm: { value: 0 },
          uFlash: { value: 0 },
          uTime: { value: 0 },
          uSunDir: { value: new Vector3(0, 0.1, -1) },
          uFog: { value: new Color(THEME_GRADE.dusk.fog.color) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main(){
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          uniform vec3 uTop; uniform vec3 uBottom;
          uniform float uStorm; uniform float uFlash; uniform float uTime; uniform vec3 uSunDir; uniform vec3 uFog;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453123); }
          float vnoise(vec2 p){
            vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x), f.y);
          }
          void main(){
            float t = smoothstep(-0.18, 0.55, vDir.y);
            vec3 sky = mix(uBottom, uTop, t);
            // Storm cloud deck: 3 octaves of noise on a flat ceiling above the
            // camera. Skipped entirely when calm (dawn pays nothing).
            if (uStorm > 0.01) {
              vec2 q = vDir.xz / (abs(vDir.y) + 0.22) * 1.3 + vec2(uTime * 0.012, uTime * 0.005);
              float n = vnoise(q) * 0.55 + vnoise(q * 2.1 + 7.0) * 0.3 + vnoise(q * 4.3 + 3.0) * 0.15;
              float cloud = smoothstep(0.38, 0.75, n) * smoothstep(-0.02, 0.2, vDir.y);
              sky = mix(sky, uBottom * 1.35 + 0.012, cloud * 0.75 * uStorm);
              // lightning lights the clouds from inside, unevenly
              sky += vec3(0.5, 0.58, 0.85) * uFlash * uStorm * (0.18 + 0.6 * n * n);
            }
            // Dawn: blue overhead, a violet band, orange low down, and scattered
            // fluffy clouds lit on their sun side. Skipped entirely at dusk.
            if (uStorm < 0.99) {
              float calm = 1.0 - uStorm;
              vec3 d = normalize(vDir);
              vec3 sd = normalize(uSunDir);
              float toSun = max(dot(d, sd), 0.0);
              vec3 dawnSky = mix(vec3(1.0, 0.66, 0.4), vec3(0.74, 0.55, 0.82), smoothstep(0.02, 0.3, d.y));
              dawnSky = mix(dawnSky, uTop, smoothstep(0.22, 0.75, d.y));
              // wide warm bloom round the sun, so the disc sits in its own light
              dawnSky += vec3(1.0, 0.55, 0.22) * pow(toSun, 6.0) * 0.4 + vec3(1.0, 0.7, 0.4) * pow(toSun, 2.2) * 0.22;
              sky = mix(sky, dawnSky, calm);
              // Clouds: noise on a flat ceiling. The same noise sampled a step
              // toward the sun says which way each puff faces: where it thins
              // out toward the sun it is a lit edge, otherwise a shaded belly.
              vec2 q = d.xz / (abs(d.y) + 0.18) * 1.7 + vec2(uTime * 0.008, uTime * 0.003);
              vec2 qs = q + normalize(sd.xz + 0.0001) * 0.3;
              float body = vnoise(q) * 0.65 + vnoise(q * 2.2 + 7.0) * 0.35;
              float cover = smoothstep(0.5, 0.6, body) * smoothstep(0.012, 0.06, d.y);
              // the lighting samples are only paid for inside a cloud: clear sky
              // is most of the screen on the close-up pages (measured: 5 fps)
              if (cover > 0.001) {
                float lit = clamp(0.5 + (body - (vnoise(qs) * 0.65 + vnoise(qs * 2.2 + 7.0) * 0.35)) * 3.5, 0.0, 1.0);
                vec3 cloudCol = mix(vec3(0.6, 0.5, 0.72), vec3(1.0, 0.94, 0.86), lit);
                cloudCol += vec3(1.0, 0.55, 0.25) * pow(toSun, 4.0) * 0.45;
                // bright rim where a cloud edge stands in front of the sun
                cloudCol += vec3(1.0, 0.85, 0.6) * cover * (1.0 - cover) * 4.0 * pow(toSun, 3.0);
                sky = mix(sky, cloudCol, cover * 0.94 * calm);
              }
              // sun rays: streaks fanning out from the sun. The angle round the
              // sun is fed to the noise as a point on a circle, so there is no seam.
              vec3 r = d - sd * dot(d, sd);
              vec3 side = normalize(cross(sd, vec3(0.0, 1.0, 0.0)));
              float ang = atan(dot(r, side), dot(r, cross(side, sd)));
              float rays = smoothstep(0.42, 0.85, vnoise(vec2(cos(ang), sin(ang)) * 3.2 + uTime * 0.02));
              sky += vec3(1.0, 0.8, 0.5) * rays * pow(toSun, 5.0) * (1.0 - pow(toSun, 80.0)) * 0.3 * calm;
            }
            // At and below the horizon the sky IS the fog colour. why: the far
            // sea fades to the fog colour, and where the sky behind it was any
            // other colour a hard line showed across the whole screen.
            // The band is narrow at dawn: the close-up pages only see the low
            // sky, and a wide band left it one flat fog colour with no clouds.
            sky = mix(uFog, sky, smoothstep(0.0, mix(0.07, 0.22, uStorm), vDir.y));
            gl_FragColor = vec4(sky, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );

  const bodyMat = useMemo(
    () =>
      new ShaderMaterial({
        // why transparent false: it still blends (additive), but three draws it
        // in the first pass with the sky, BEFORE land (see renderOrder on the
        // Ocean mesh), so islands, boats and the lighthouse cover it. In the
        // transparent pass it was drawn last and showed through the islands.
        transparent: false,
        depthWrite: false,
        depthTest: false,
        fog: false,
        blending: AdditiveBlending,
        uniforms: {
          uCore: { value: new Color(THEME_GRADE.dusk.bodyColor) },
          uGlow: { value: new Color(THEME_GRADE.dusk.bodyGlow) },
          uSoft: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform vec3 uCore; uniform vec3 uGlow; uniform float uSoft;
          void main(){
            float d = distance(vUv, vec2(0.5));
            // uSoft (dawn): no hard rim, the sun melts into the haze round it.
            // The moon keeps its crisp edge.
            float core = smoothstep(0.32, mix(0.16, 0.03, uSoft), d);
            float glow = smoothstep(0.5, 0.0, d);
            vec3 c = mix(uGlow, uCore, core);
            gl_FragColor = vec4(c, glow);
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );

  // cached targets -- rebuilt only on theme change (no per-frame allocation)
  const t = useMemo(() => {
    const g = THEME_GRADE[theme];
    return {
      top: new Color(g.skyTop),
      bottom: new Color(g.skyBottom),
      fog: new Color(g.fog.color),
      core: new Color(g.bodyColor),
      glow: new Color(g.bodyGlow),
      dir: new Vector3(...(bodyDir ?? g.bodyDir)).normalize().multiplyScalar(BODY_DIST),
      size: g.bodySize * 6,
      stars: g.stars,
    };
  }, [theme, bodyDir]);

  const body = useRef<Group>(null);
  const discAt = useRef(new Vector3(0, 0, -1));   // current unit direction camera -> disc
  const stars = useRef<Points>(null);

  useFrame(({ camera }, dt) => {
    const k = Math.min(1, dt * LERP);
    domeMat.uniforms.uStorm.value = storm.amount;
    domeMat.uniforms.uFlash.value = storm.flash;
    domeMat.uniforms.uTime.value += dt;
    (domeMat.uniforms.uTop.value as Color).lerp(t.top, k);
    (domeMat.uniforms.uBottom.value as Color).lerp(t.bottom, k);
    (domeMat.uniforms.uFog.value as Color).lerp(t.fog, k);
    (bodyMat.uniforms.uCore.value as Color).lerp(t.core, k);
    (bodyMat.uniforms.uGlow.value as Color).lerp(t.glow, k);
    (domeMat.uniforms.uSunDir.value as Vector3).copy(t.dir).normalize();
    bodyMat.uniforms.uSoft.value = 1 - storm.amount;

    if (body.current) {
      if (discElevation) {
        // a real sky object: placed from the camera, so it keeps its height
        // above the sea however high the camera sits
        const e = discElevation(camera.position.y, Math.asin(camera.getWorldDirection(TMP).y));
        TMP.set(t.dir.x, 0, t.dir.z).normalize().multiplyScalar(Math.cos(e));
        TMP.y = Math.sin(e);
        discAt.current.lerp(TMP, k);
        discDirection.copy(discAt.current).normalize();
        body.current.position.copy(discAt.current).multiplyScalar(BODY_DIST).add(camera.position);
        body.current.lookAt(camera.position);
      } else {
        body.current.position.lerp(t.dir, k);
        body.current.lookAt(0, 0, 0);
      }
      body.current.scale.x += (t.size - body.current.scale.x) * k;
      body.current.scale.y = body.current.scale.x;
    }
    if (stars.current) {
      const m = stars.current.material as PointsMaterial;
      m.transparent = true;
      m.opacity += (t.stars - m.opacity) * k;
      stars.current.visible = m.opacity > 0.01;
    }
  });

  return (
    <group>
      <mesh material={domeMat} renderOrder={-10}>
        <sphereGeometry args={[DOME_R, 32, 16]} />
      </mesh>

      {/* renderOrder goes on the mesh: on a group, three sorts by it before
          anything else, which drew the disc first and the sky over it */}
      <group ref={body}>
        <mesh material={bodyMat} renderOrder={-9}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      </group>

      {/* Stars: cast as RefObject<Points> -- drei's Stars exposes a Points ref */}
      <Stars ref={stars as React.RefObject<Points>} radius={100} depth={60} count={1000} factor={6} saturation={0} fade speed={0.4} />
    </group>
  );
}
