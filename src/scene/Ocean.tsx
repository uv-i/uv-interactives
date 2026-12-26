'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  ShaderMaterial, Color, Vector2, Vector3,
  WebGLRenderTarget, OrthographicCamera, PlaneGeometry,
  type Mesh,
} from 'three';
import { useReveal } from '@/scene/reveal/revealStore';
import { storm, STORM_WAVE_GAIN } from '@/scene/storm/stormState';
import { openWater } from '@/scene/cameraStore';
import { OCEAN_SIZE, SHORES, WAVE_TRAINS, oceanClock, oceanWarp } from '@/scene/waveMath';

const f = (v: number) => v.toFixed(2);
const LOOK_TMP = new Vector3();

// ponytail: 1024×1024 world-space top-down terrain map, every 8th frame
const DEPTH_SIZE = 1024;
const PREPASS_EVERY = 8;
// phones: the foam map only changes while the islands rise, so 2 redraws a
// second at a quarter of the pixels is plenty
const LITE_PREPASS_EVERY = 30;
const LITE_DEPTH_SIZE = 512;

// Encodes world-space Y into red channel for the shore-foam pass.
// Prepass uses an overhead ortho camera — world-anchored, not screen-space.
const worldYVertex = /* glsl */ `
varying float vWorldY;
void main(){
  vWorldY = (modelMatrix * vec4(position, 1.0)).y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const worldYFragment = /* glsl */ `
varying float vWorldY;
void main(){
  float enc = clamp((vWorldY + 10.0) / 30.0, 0.001, 1.0);
  gl_FragColor = vec4(enc, 0.0, 0.0, 1.0);
}`;

const common = /* glsl */ `
uniform float uTime;
uniform float uStorm;
uniform float uCalm;       // 1 = open water behind page content: detail off
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453123); }
float vnoise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  float a=hash(i), b=hash(i+vec2(1.0,0.0)), c=hash(i+vec2(0.0,1.0)), d=hash(i+vec2(1.0,1.0));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p){
  float v=0.0, a=0.5;
  for(int i=0;i<4;i++){ v+=a*vnoise(p); p=p*2.02+vec2(13.1,7.3); a*=0.5; }
  return v;
}
// 2-octave noise for the FRAGMENT shader. why: the ocean covers most of the
// screen, so every octave here is paid per pixel; 4-octave fbm stays in the
// vertex shader only, where it is paid per vertex.
float fbm2(vec2 p){ return vnoise(p) * 0.65 + vnoise(p * 2.02 + vec2(13.1, 7.3)) * 0.35; }
vec3 gerstner(vec2 p, vec2 dir, float steep, float wl, float speed){
  float k = 6.2831853 / wl;
  float c = sqrt(9.8 / k);
  vec2 d = normalize(dir);
  float f = k * (dot(d, p) - c * uTime * speed);
  float a = steep / k;
  return vec3(d.x * (a * cos(f)), a * sin(f), d.y * (a * cos(f)));
}
// Finds the nearest shore: its distance and the direction pointing out to sea.
void shore(vec2 p, vec4 e, inout float dMin, inout vec2 dir){
  vec2 q = (p - e.xy) / e.zw;
  float d = (length(q) - 1.0) * min(e.z, e.w);
  if (d < dMin) { dMin = d; dir = q / e.zw; }
}
// Waves that hit an island bounce back: rings spreading out from each
// shoreline, strongest at the shore, gone ~25 units out (storm only).
// p = world xz. Returns (strength 0..1, phase, direction out to sea).
// waveMath.ts shoreRing is the CPU copy — keep them identical.
vec4 shoreRing(vec2 p){
  float dS = 1000.0;
  vec2 dirS = vec2(1.0, 0.0);
${SHORES.map((e) => `  shore(p, vec4(${e.map((v) => v.toFixed(1)).join(', ')}), dS, dirS);`).join('\n')}
  if (dS >= 30.0) return vec4(0.0, 0.0, 1.0, 0.0);
  float w = exp(-max(dS, 0.0) / 9.0) * smoothstep(30.0, 20.0, dS) * uStorm;
  float ph = 1.25 * dS - uTime * 1.7 + (vnoise(p * 0.15) - 0.5) * 3.0;   // moves outward
  return vec4(w, ph, normalize(dirS));
}
vec3 waveDisp(vec2 g0){
  vec2 warp = vec2(
    fbm(g0 * 0.05 + vec2(0.0, uTime * 0.02)),
    fbm(g0 * 0.05 + vec2(5.2, -uTime * 0.015))
  );
  vec2 g = g0 + (warp - 0.5) * 8.0;
  vec3 disp = vec3(0.0);
${WAVE_TRAINS.map(([dx, dy, st, wl, sp]) => `  disp += gerstner(g, vec2(${f(dx)}, ${f(dy)}), ${f(st)}, ${f(wl)}, ${f(sp)});`).join('\n')}
  float chop = fbm(g * 0.16 + vec2(uTime * 0.16, uTime * 0.04)) * 0.65
             + fbm(g * 0.42 + vec2(-uTime * 0.09, uTime * 0.05)) * 0.30;
  disp.y += (chop - 0.5) * 0.5;
  disp.x += (fbm(g * 0.22 + vec2(uTime * 0.03, 0.0)) - 0.5) * 0.35;
  disp.z += (fbm(g * 0.22 + vec2(9.0, -uTime * 0.03)) - 0.5) * 0.35;
  // near a shore the rings take over from the open-sea waves
  vec4 ring = shoreRing(vec2(g0.x, -g0.y));
  disp *= 1.0 - 0.55 * ring.x;
  disp.y += 0.3 * ring.x * sin(ring.y);
  // Storm: taller, sharper swell. BoatBuoyancy2.tsx applies the same gain.
  return disp * (1.0 + uStorm * ${STORM_WAVE_GAIN.toFixed(2)});
}
`;

const vertex = /* glsl */ `
uniform float uReveal;
varying float vH;
varying vec3 vPos;
varying vec3 vNormal;
${common}
void main(){
  vec3 pos = position;
  vec2 g = position.xy;
  vec3 d0 = waveDisp(g) * uReveal;
  float e = 0.6;
  float hx = waveDisp(g + vec2(e, 0.0)).y * uReveal;
  float hy = waveDisp(g + vec2(0.0, e)).y * uReveal;
  vec3 nLocal = normalize(vec3(-(hx - d0.y) / e, -(hy - d0.y) / e, 1.0));
  vNormal = normalize(normalMatrix * nLocal);
  pos.x += d0.x;
  pos.y += d0.z;
  pos.z += d0.y;
  vH = d0.y;
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uMoonFoot;
uniform vec3 uShade[6];    // cloud shadows on the water: x, z, radius
uniform vec2 uShadeDir;    // the way they stretch (away from the low sun)
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform sampler2D tWorldY;
uniform float uSize;
uniform float uFlash;
varying float vH;
varying vec3 vPos;
varying vec3 vNormal;
${common}
// One wave train: adds its height and slope at p. Same numbers as gerstner().
void waveTrain(vec2 p, vec2 dir, float steep, float wl, float speed, float w, inout float h, inout vec2 gr){
  float k = 6.2831853 / wl;
  vec2 d = normalize(dir);
  float f = k * (dot(d, p) - sqrt(9.8 / k) * uTime * speed);
  h += w * steep / k * sin(f);
  gr += d * (w * steep * cos(f));
}
// Height of the ground at one point of the top-down terrain map (world y);
// -10 where there is none.
float groundY(vec2 uv) {
  float enc = texture2D(tWorldY, uv).r;
  return enc <= 0.001 ? -10.0 : enc * 30.0 - 10.0;
}
// 1 where the ground reaches the waterline or stands above it
float landAt(vec2 uv) { return step(-0.25, groundY(uv)); }

void main(){
  vec3 n = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vPos);
  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  float h = clamp(vH * 1.5 + 0.5, 0.0, 1.0);
  float fn = fbm2(vPos.xz * 0.35 + vec2(uTime * 0.04, -uTime * 0.03));
  // Storm: the pattern on the water IS the waves. The four wave trains that
  // move the surface (waveDisp) are 3-14 units long, but the mesh has a vertex
  // only every 17-37 units and cannot show them. So their height and slope are
  // worked out again here, per pixel, and the water is lit from that.
  // why not noise patches (the previous attempt): value noise has no direction
  // and read as a maze, not as waves.
  float hn = 0.0;                    // wave height, about -1..1
  vec3 nw = vec3(0.0, 1.0, 0.0);     // per-pixel wave normal
  if (uStorm > 0.01) {
    vec2 p = vec2(vPos.x, -vPos.z);  // ocean-plane coords, as in the vertex shader
    // bend the wave fronts so they never run ruler-straight
    p += (vec2(vnoise(p * 0.06 + vec2(0.0, uTime * 0.02)),
               vnoise(p * 0.06 + vec2(5.2, -uTime * 0.015))) - 0.5) * 9.0;
    // the two short trains shimmer when far away; fade them out with distance
    float fine = 1.0 - smoothstep(70.0, 230.0, length(cameraPosition - vPos));
    float hp = 0.0;
    vec2 gr = vec2(0.0);
    // (the two short trains fade with distance)
${WAVE_TRAINS.map(([dx, dy, st, wl, sp]) => `    waveTrain(p, vec2(${f(dx)}, ${f(dy)}), ${f(st)}, ${f(wl)}, ${f(sp)}, ${wl < 8 ? 'fine' : '1.0'}, hp, gr);`).join('\n')}
    // the shoreline rings, same as the vertex shader moves the surface by
#ifndef LITE
    vec4 ring = shoreRing(vPos.xz);
    hp = hp * (1.0 - 0.55 * ring.x) + 0.3 * ring.x * sin(ring.y);
    gr = gr * (1.0 - 0.55 * ring.x) + vec2(ring.z, -ring.w) * (0.375 * ring.x * cos(ring.y));
#endif
    hn = hp / 0.46;
    gr *= 1.0 + uStorm * ${STORM_WAVE_GAIN.toFixed(2)};
    // Wind ripples: three short, crossing trains that only tilt the surface.
    // why: with nothing smaller than the 5-14 unit swell the water shades as
    // long smooth folds — cloth, not sea. Their phase is jittered by noise so
    // they never form a grid, and they fade out where a pixel is wider than a ripple.
    // LITE (phones): no shoreline rings or wind ripples in the shading. The far
    // phone camera already faded the ripples out by size, and each train costs
    // every sea pixel a sine and a cosine.
#ifndef LITE
    float rip = 1.0 - smoothstep(60.0, 240.0, length(cameraPosition - vPos));
    // ...and by size on screen: px is how much water one pixel covers. From the
    // far phone camera a ripple is only ~10 pixels long, and three regular
    // trains that small read as a checkerboard. Full strength at 10+ pixels
    // per ripple, gone under 5.
    float px = length(fwidth(vPos.xz));
    rip *= 1.0 - smoothstep(0.26, 0.52, px);
    rip *= 1.0 - uCalm;   // behind page content the ripples are only noise
    // phase jitter of more than one ripple length, so the trains never line up
    vec2 pr = p + (fn - 0.5) * 4.5;
    float hr = 0.0;
    // close-up views (the route cameras sit 15-40 units from the water): the
    // ripples above are wide on screen there, so they get stronger and two
    // shorter trains fade in. Gone by 70 units, where they would only shimmer.
    float near = 1.0 - smoothstep(18.0, 70.0, length(cameraPosition - vPos));
    rip *= 1.0 + 0.7 * near;
    if (rip > 0.001) {
    waveTrain(pr, vec2( 0.9, 0.5), 0.11, 2.6, 2.2, rip, hr, gr);
    waveTrain(pr, vec2(-0.4, 1.0), 0.10, 1.8, 2.6, rip, hr, gr);
    waveTrain(pr, vec2( 0.7,-0.8), 0.09, 3.7, 2.0, rip, hr, gr);
    if (near > 0.0) {
      vec2 pn = p + (fn - 0.5) * 1.2;
      waveTrain(pn, vec2(-0.8, 0.45), 0.16, 1.1, 3.0, near, hr, gr);
      waveTrain(pn, vec2( 0.3,-1.0 ), 0.14, 0.7, 3.4, near, hr, gr);
    }
    }
#endif
    nw = normalize(vec3(-gr.x, 1.0, gr.y));
  }
  float tone = mix(h, 0.34 + hn * 0.18 + (fn - 0.5) * 0.2, uStorm);
  vec3 col = mix(uDeep, uShallow, clamp(tone, 0.0, 1.0));
  col = mix(col, uShallow, fres * 0.3 * (1.0 - uStorm * 0.7));
  vec3 R = reflect(-normalize(uSunDir), n);
  float spec = pow(max(dot(R, V), 0.0), 120.0);
  col += uSunColor * spec * 0.9 * (1.0 - uStorm);   // the hard glint follows the coarse mesh

  // Dawn: a calm sea with a path of sun glitter running toward the viewer.
  // Small ripples tilt the surface per pixel; a tight highlight off the low sun
  // then lands only on the ripple faces that line up. Skipped at dusk.
  if (uStorm < 0.99 && uCalm < 0.99) {
    vec2 pd = vec2(vPos.x, -vPos.z) + (fn - 0.5) * 2.5;
    float ripD = 1.0 - smoothstep(90.0, 320.0, length(cameraPosition - vPos));
    float hd = 0.0;
    vec2 gd = vec2(0.0);
    waveTrain(pd, vec2( 0.9, 0.5), 0.07, 2.6, 1.2, ripD, hd, gd);
    waveTrain(pd, vec2(-0.4, 1.0), 0.06, 1.8, 1.5, ripD, hd, gd);
    waveTrain(pd, vec2( 0.7,-0.8), 0.05, 3.7, 1.0, ripD, hd, gd);
    vec3 nd = normalize(vec3(-gd.x, 1.0, gd.y) + vec3(n.x, 0.0, n.z) * 0.5);
    float gs = max(dot(reflect(-normalize(uSunDir), nd), V), 0.0);
    // a tight sparkle on top of a wider warm sheen: the sparkle alone is too
    // sparse to read as a path from the hero camera
    float glit = pow(gs, 110.0) * 1.3 + pow(gs, 18.0) * 0.22;
    // Cloud shadows: long soft ovals on the water. This is what stops the
    // clouds looking pasted on: something under them answers to them.
    float sh = 0.0;
    // why 6 and squared distances: 12 with a square root each cost 5 fps at
    // 1920x1080 on integrated graphics (measured).
#ifndef LITE
    for (int i = 0; i < 6; i++) {
      vec2 dv = vPos.xz - uShade[i].xy;
      vec2 o = vec2(dot(dv, uShadeDir) / 2.3, dot(dv, vec2(-uShadeDir.y, uShadeDir.x)));
      sh = max(sh, 1.0 - smoothstep(0.1, 1.0, dot(o, o) / (uShade[i].z * uShade[i].z)));
    }
#endif
    sh *= (1.0 - uStorm) * (1.0 - uCalm);
    col *= 1.0 - 0.3 * sh;
    col += uSunColor * glit * (1.0 - uStorm) * (1.0 - uCalm) * (1.0 - 0.8 * sh);
  }

  float moonPath = 0.0;
  if (uStorm > 0.01) {
    vec3 L = normalize(uSunDir);
    // wave faces turned to the moon are lighter, faces turned away darker
    col *= 1.0 + (dot(nw, L) - L.y) * 0.9 * uStorm;
    // moonlight glancing off the wave faces: a tight highlight, so it lands
    // as scattered glints on the ripples instead of one broad satin sheen
    float sheen = pow(max(dot(reflect(-L, nw), V), 0.0), 60.0);
    col += uSunColor * sheen * 0.4 * uStorm * (1.0 - 0.75 * uCalm);
    // The moon's reflection: a path of glints on the water under the moon.
    // Narrow at the horizon, wider toward the viewer, soft-edged, and made of
    // separate sparkles on the wave faces that tilt toward the viewer.
    // why not a true mirror highlight (tried twice): the moon is a few degrees
    // up, so its mirror point is ~700 units out, past the fog, and the steep
    // storm waves scatter a stand-in highlight into nothing.
    // why not a flat lit wedge (tried): it read as a pale rectangle laid on the sea.
    vec2 toMoon = normalize(L.xz);
    vec2 look = vPos.xz - cameraPosition.xz;
    float ld = length(look);
    vec2 lookN = look / ld;
    float side = lookN.x * toMoon.y - lookN.y * toMoon.x;       // sine of the angle off the moon's bearing
    float halfW = mix(0.085, 0.03, smoothstep(60.0, 420.0, ld)) * (0.75 + 0.5 * fn);
    float band = exp(-side * side / (halfW * halfW)) * step(0.0, dot(lookN, toMoon));
    float facing = dot(nw.xz, -toMoon);
    float glint = smoothstep(0.06, 0.34, facing);
    glint *= glint;
    // nothing above the moon's lower edge: the far sea there is all fog
    float below = smoothstep(uMoonFoot, uMoonFoot - 0.035, -V.y);
    moonPath = band * (0.1 + 1.6 * glint) * smoothstep(25.0, 110.0, ld) * below * 0.75 * uStorm * (1.0 - uCalm);
  }

  // Wave-crest foam: on the tops of the per-pixel waves in the storm, on the
  // mesh swell otherwise; broken up by noise either way
  float crest = smoothstep(0.14 + uStorm * 0.08, 0.32 + uStorm * 0.2,
                           mix(vH + (fn - 0.5) * 0.22, hn * 0.42 + (fn - 0.5) * 0.3, uStorm));
  float foamPatch = smoothstep(0.55 - uStorm * 0.2, 0.9 - uStorm * 0.2, fn);
  // foam is unlit, so at night it must be dimmed by hand or it glows
  // night foam: dimmed and tinted blue so it reads as moonlit, not as white paint
  vec3 foamCol = mix(vec3(0.9, 0.95, 1.0), vec3(0.42, 0.52, 0.72), uStorm) * (1.0 + uFlash * 0.5);
  col = mix(col, foamCol, crest * foamPatch * (0.35 - uStorm * 0.1) * (1.0 - 0.75 * uCalm));
  // lightning: the whole sea surface catches the flash, crests most
  col += vec3(0.45, 0.55, 0.8) * uFlash * (0.06 + 0.2 * h + 0.25 * fres);

  // Shore foam: soft-blurred world-space terrain sample
  // The foam camera looks straight down with its top edge toward -z, so the
  // map's v axis runs opposite to world z. why: with +z here the whole map was
  // mirrored front to back and every shoreline was drawn on the far side of the
  // scene (the slab on Contact, the arcs on Games were other islands' shores).
  vec2 worldUV = vec2(vPos.x, -vPos.z) / uSize + 0.5;
  vec2 waveOff = vec2(
    vnoise(vPos.xz * 0.11 + vec2(uTime * 0.14, 0.0)) - 0.5,
    vnoise(vPos.xz * 0.11 + vec2(0.0, -uTime * 0.11)) - 0.5
  ) * 0.003;
  float pulse = 0.5 + 0.5 * sin(uTime * 1.4 + vPos.x * 0.22 + vPos.z * 0.17);
  // Shore foam = how much land lies within reach of this bit of water: eight
  // samples of a land/no-land mask on a ring whose radius breathes with the
  // pulse (further in the storm).
  // why a mask and not heights or sea-bed depth (both tried): the islands drop
  // off steeply and their underwater skirts are a few big triangles, so depth
  // gave either no foam or straight-edged slabs. Distance to land is even.
  float reach = (2.0 + pulse * (2.4 + uStorm * 1.4)) / uSize;
  vec2 fuv = worldUV + waveOff;
  float d = reach * 0.6;
  // (not sampled at all on open water: nine texture reads per pixel saved)
  float near = 0.0;
  if (uCalm < 0.99) near = landAt(fuv + vec2( reach, 0.0)) + landAt(fuv + vec2(-reach, 0.0))
             + landAt(fuv + vec2(0.0,  reach)) + landAt(fuv + vec2(0.0, -reach))
#ifndef LITE
             + landAt(fuv + vec2( d,  d)) + landAt(fuv + vec2(-d,  d))
             + landAt(fuv + vec2( d, -d)) + landAt(fuv + vec2(-d, -d));
#else
             ; near *= 2.0;   // four samples stand in for eight
#endif
  // not on water that is washing over ground well clear of the sea
  float proximity = 0.0;
  if (near > 0.0) proximity = smoothstep(0.0, 4.5, near) * (1.0 - step(0.4, groundY(fuv)));
  if (proximity > 0.001) {
    float foamN = fbm2(vPos.xz * 0.45 + vec2(uTime * 0.18, -uTime * 0.12));
    // Solid at the waterline, breaking into lacy patches further out.
    float lace = smoothstep(1.0 - 0.62 * proximity, 1.3 - 0.62 * proximity, foamN + 0.35);
    float shoreFoam = proximity * lace * 0.8;
    col = mix(col, foamCol, clamp(shoreFoam, 0.0, 1.0) * (0.55 + uStorm * 0.1));
  }

  // Horizon fog
  float dist = length(cameraPosition.xz - vPos.xz);
  // was uFogNear * 0.4, tuned for a camera 60 units out; the camera now sits
  // 85-185 out and the water round the islands was half fog colour
  // The sea keeps its colour further out than the land's fog would allow
  // (x1.3 / x1.45) and the haze band at the horizon is narrow (was 0.18): the
  // water used to fade out half way up the screen.
  float distFog = smoothstep(uFogNear * 1.3, uFogFar * 1.45, dist);
  float horizonFog = 1.0 - smoothstep(0.0, 0.1, abs(V.y));
  float fogT = clamp(distFog + horizonFog * (1.0 - distFog), 0.0, 1.0);
  // The sea ends in haze just under the sun/moon, wherever the disc is drawn.
  // why: on tall screens the real horizon is behind the hero text, so the disc
  // is drawn lower (discElevation) and sat on open water with waves round it.
  // Moving the disc up hides it behind the text; moving the camera to show sky
  // puts the islands under the Leo panel. So the visible horizon comes down to
  // the disc instead. On wide screens the disc is on the true horizon and this
  // only touches the last few degrees of sea, which are fog already.
  // (ends a little below the disc, so the sun/moon stands clear of the water)
  float skyline = smoothstep(uMoonFoot - 0.1, uMoonFoot - 0.035, -V.y);
  fogT = max(fogT, skyline);
  col = mix(col, uFogColor, fogT);
  // added after the fog so the column still shows on the far water (a fifth strength there)
  col += uSunColor * moonPath * (1.0 - fogT * 0.6);

  gl_FragColor = vec4(col, 1.0);
  // Convert to the output colour space. Without this the colours were only right
  // on tiers with the effect composer (it converts at the end); on the low tier
  // they went to the screen unconverted: too dark and too saturated.
  #include <colorspace_fragment>
}
`;

export function Ocean({
  size = OCEAN_SIZE,
  segments = 150,
  sunDir = [40, 16, 20] as [number, number, number],
  discElevation,
  deep = '#0c3d54',
  shallow = '#2f86a6',
  sunColor = '#ffe7b3',
  fogColor = '#222a52',
  fogNear = 85,
  fogFar = 250,
  shade,
  shadeDir = [1, 0] as [number, number],
  lite = false,
}: {
  /** phones: cheaper water shading and a smaller, rarer foam map */
  lite?: boolean;
  /** up to 6 soft shadows on the water: [x, z, radius] (dawn clouds) */
  shade?: [number, number, number][];
  /** unit direction on the water the shadows stretch along */
  shadeDir?: [number, number];
  size?: number;
  segments?: number;
  sunDir?: [number, number, number];
  /** angle of the sun/moon disc above eye level for a camera height; trims the moon reflection */
  discElevation?: (camY: number, pitch: number) => number;
  deep?: string;
  shallow?: string;
  sunColor?: string;
  fogColor?: string;
  fogNear?: number;
  fogFar?: number;
}) {
  const meshRef = useRef<Mesh>(null);
  const current = useReveal((s) => s.stage);
  const frameRef = useRef(0);

  const { worldYTarget, worldYMat, prepassCam } = useMemo(() => {
    const t = new WebGLRenderTarget(lite ? LITE_DEPTH_SIZE : DEPTH_SIZE, lite ? LITE_DEPTH_SIZE : DEPTH_SIZE);
    const m = new ShaderMaterial({
      vertexShader: worldYVertex,
      fragmentShader: worldYFragment,
    });
    // Overhead orthographic camera covers the full ocean plane
    const c = new OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.1, 200);
    c.position.set(0, 100, 0);
    c.lookAt(0, 0, 0);
    c.updateMatrixWorld(true);
    c.layers.disableAll();
    c.layers.enable(0); // ponytail: only see default-layer terrain; beam is on layer 2
    return { worldYTarget: t, worldYMat: m, prepassCam: c };
  }, [size, lite]);

  // Rows and columns packed tight round the islands — see oceanWarp.
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(size, size, segments, segments);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setXY(i, oceanWarp(pos.getX(i)), oceanWarp(pos.getY(i)));
    return g;
  }, [size, segments]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        defines: lite ? { LITE: '' } : {},
        uniforms: {
          uTime:       { value: 0 },
          uReveal:     { value: 0 },
          uDeep:       { value: new Color(deep) },
          uShallow:    { value: new Color(shallow) },
          uSunColor:   { value: new Color(sunColor) },
          uSunDir:     { value: new Vector3(...sunDir).normalize() },
          uFogColor:   { value: new Color(fogColor) },
          uFogNear:    { value: fogNear },
          uFogFar:     { value: fogFar },
          tWorldY:     { value: null },
          uSize:       { value: size },
          uStorm:      { value: 0 },
          uCalm:       { value: 0 },
          uMoonFoot:   { value: 1 },
          uFlash:      { value: 0 },
          // unused slots sit far away with radius 1
          uShade:      { value: Array.from({ length: 6 }, (_, i) => new Vector3(...(shade?.[i] ?? [1e6, 1e6, 1]))) },
          uShadeDir:   { value: new Vector2(...shadeDir) },
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const targets = useMemo(
    () => ({
      deep:     new Color(deep),
      shallow:  new Color(shallow),
      sunColor: new Color(sunColor),
      sunDir:   new Vector3(...sunDir).normalize(),
      fogColor: new Color(fogColor),
      fogNear,
      fogFar,
    }),
    [deep, shallow, sunColor, sunDir, fogColor, fogNear, fogFar, lite],
  );

  useFrame(({ gl, scene, camera }, dt) => {
    // sine of the angle of the moon's lower edge (disc radius ~0.045 rad)
    material.uniforms.uMoonFoot.value = discElevation
      ? Math.sin(discElevation(camera.position.y, Math.asin(camera.getWorldDirection(LOOK_TMP).y)) - 0.045)
      : 1;
    // World-Y prepass: render scene from above with ortho cam into color RT
    // (skipped on open water: no shore in frame, so no foam map is needed)
    if (frameRef.current % (lite ? LITE_PREPASS_EVERY : PREPASS_EVERY) === 0 && meshRef.current && openWater.amount < 0.99) {
      meshRef.current.visible = false;
      scene.overrideMaterial = worldYMat;
      gl.setRenderTarget(worldYTarget);
      gl.clear(true, true, false);
      gl.render(scene, prepassCam);
      gl.setRenderTarget(null);
      scene.overrideMaterial = null;
      meshRef.current.visible = true;
      material.uniforms.tWorldY.value = worldYTarget.texture;
    }
    frameRef.current++;

    material.uniforms.uTime.value += dt;
    oceanClock.t = material.uniforms.uTime.value; // boats ride the same clock
    material.uniforms.uStorm.value = storm.amount;
    material.uniforms.uCalm.value = openWater.amount;
    material.uniforms.uFlash.value = storm.flash;
    const target  = current >= 0 ? 1 : 0;
    const uReveal = material.uniforms.uReveal;
    uReveal.value += (target - uReveal.value) * Math.min(1, dt * 2.2);
    const k = Math.min(1, dt * 1.8);
    (material.uniforms.uDeep.value     as Color).lerp(targets.deep,     k);
    (material.uniforms.uShallow.value  as Color).lerp(targets.shallow,  k);
    (material.uniforms.uSunColor.value as Color).lerp(targets.sunColor, k);
    (material.uniforms.uSunDir.value   as Vector3).lerp(targets.sunDir, k);
    (material.uniforms.uFogColor.value as Color).lerp(targets.fogColor, k);
    material.uniforms.uFogNear.value +=
      (targets.fogNear - material.uniforms.uFogNear.value) * k;
    material.uniforms.uFogFar.value +=
      (targets.fogFar  - material.uniforms.uFogFar.value)  * k;
  });

  return (
    // why renderOrder: sea first, then sky, then the sun/moon disc (SkyDome),
    // then land. The disc is drawn with no depth test so it shows over the far
    // sea; land drawn after it covers it. Drawn last (as before) the disc showed
    // through islands on the close-up pages. Cost: sea pixels under the islands
    // are shaded and then covered.
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} material={material} renderOrder={-20}>
      <primitive object={geometry} attach="geometry" />
    </mesh>
  );
}
