/**
 * One lit shader for the whole world plus a few translucent ones.
 * why one: every prop shares the same water, the same art flood and the same
 * headlamp, so one material means a handful of draw calls and no extra passes.
 *
 * The layers are plain uniforms (0..1). Turning a layer on is animating a number.
 * RULE: anything drawn to the screen ends with <colorspace_fragment>.
 * RULE: no backticks in GLSL comments.
 */
import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';

const c = (h: string) => new Color('#' + h);
export const U = {
  uT: { value: 0 },
  uArtPos: { value: new Vector3() }, uArtR: { value: 20 },   // the art flood: a sphere growing from the pickup
  uPhys: { value: 1 }, uLight: { value: 1 }, uJuice: { value: 1 }, uDawn: { value: 0 }, uDeep: { value: 0 },
  uHue: { value: 0 },   // the paint slider: turns every colour in the world but the sub's
  uLonely: { value: 0 }, uTint: { value: new Vector3(1, 1, 1) },   // the mood where the sub is: alone in the dark before Light, and a colour for each depth
  uCity: { value: 0 }, uShip: { value: 0 },   // the drowned city: oil lamps burning, then the market and the kolam
  uCalm: { value: 1 },   // 1 = the whole block in view: reef and rock step back so the gold sub leads. 0 = down there with it.
  uLamp: { value: new Vector3() }, uLampDir: { value: new Vector3(1, 0, 0) }, uLampPow: { value: 1 },
  uShal: { value: c('56d6d9') }, uMid: { value: c('3a6fd0') }, uDeepC: { value: c('2a1466') },
  uSun: { value: new Vector3(-0.5, 1.15, 0.72).normalize() },
  uSunPos: { value: new Vector3() },   // the sun you can see: only at the ending, going down behind the mountain
  // What touches the surface: x, z, then half its length as an arrow. Rings spread from each. uSplash: x, z, seconds since something big hit.
  uTouch: { value: Array.from({ length: 7 }, () => new Vector4()) }, uSplash: { value: new Vector3(0, 0, 99) },
  uSunUv: { value: new Vector2(0.3, 0.8) },                                            // where it is on screen, for the glow behind
};

/** The same wave on the CPU, so boats sit on it. */
export function waveAt(x: number, z: number) {
  const t = U.uT.value, r = Math.hypot(x + 3, z + 3), s = x - z, c = 0.5 + 0.5 * Math.sin(r * 3.3 + t * 1.2 + 0.8 * Math.sin(s * 0.8));
  return (0.14 * c * c * c * (0.6 + 0.4 * Math.sin(s * 1.1 - r * 0.7 + 1)) + 0.012 * Math.sin(x * 2.6 + z * 1.7 + t)) * U.uPhys.value - 0.05;
}

const COMMON = /* glsl */ `
  uniform float uT, uArtR, uPhys, uLight, uJuice, uDawn, uDeep, uLampPow, uCalm, uCity, uShip, uLonely, uHue;
  uniform vec3 uArtPos, uLamp, uLampDir, uShal, uMid, uDeepC, uSun, uTint;
  float flood(vec3 p) { return smoothstep(0.0, 0.7, uArtR - distance(p, uArtPos)); }
  float wave(vec2 p) {
    // One family of swells rolling in to the island's corner. MUST match waveAt below.
    float r = length(p + 3.0), s = p.x - p.y;
    float c = 0.5 + 0.5 * sin(r * 3.3 + uT * 1.2 + 0.8 * sin(s * 0.8));
    return (0.14 * c * c * c * (0.6 + 0.4 * sin(s * 1.1 - r * 0.7 + 1.0)) + 0.012 * sin(p.x * 2.6 + p.y * 1.7 + uT)) * uPhys - 0.05;
  }
  vec3 waterAt(float y) {
    float d = clamp(-y / 5.4, 0.0, 1.0);
    vec3 w = mix(uShal, uMid, smoothstep(0.0, 0.4, d));
    w = mix(w, uDeepC, smoothstep(0.35, 1.0, d));
    return mix(w * uTint, w * vec3(1.12, 1.05, 1.08) + vec3(0.05, 0.03, 0.02), uDawn);
  }
  uniform vec3 uSunPos;
  // Before the light pickup the deep half of the sea is nearly black, but for a small pool round the sub.
  float gloom(vec3 p) {
    vec3 d = p - uLamp; float pool = 0.2 * exp(-1.5 * dot(d.xy, d.xy)) * uLonely;
    return 1.0 - smoothstep(-1.4, -2.7, p.y) * (1.0 - uLight) * (0.93 + 0.045 * uLonely - pool);
  }
`;

/** Distance the view ray travels inside the block, exactly: no volumetrics needed. */
const FOG = /* glsl */ `
  float inWater(vec3 p, vec3 toCam) {
    vec2 d = vec2(toCam.x < 0.0 ? min(toCam.x, -1e-3) : max(toCam.x, 1e-3), toCam.z < 0.0 ? min(toCam.z, -1e-3) : max(toCam.z, 1e-3));
    float tx = (sign(d.x) * 3.0 - p.x) / d.x, tz = (sign(d.y) * 3.0 - p.z) / d.y;
    float ty = (0.05 - p.y) / max(toCam.y, 1e-3);
    return max(min(min(tx, tz), ty), 0.0);
  }
  // Seen down through the surface: 1 where the ray leaves by the top and not by a cut side.
  float byTop(vec3 p, vec3 toCam) {
    vec2 d = abs(toCam.xz) + 1e-3, room = 3.0 - p.xz * sign(toCam.xz);
    return cameraPosition.y > 0.3 ? smoothstep(-0.02, 0.02, min(room.x / d.x, room.y / d.y) - (0.05 - p.y) / max(toCam.y, 1e-3)) : 0.0;
  }
`;

const NOISE = /* glsl */ `
  float grain(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float lumps(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(grain(i), grain(i + vec3(1, 0, 0)), f.x), mix(grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), f.x), mix(grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
`;
const WORLD_VERT = /* glsl */ `
  attribute vec3 aAux, aCenter;
  #ifdef USE_INSTANCING_COLOR
    // instanceColor is declared by three
  #endif
  varying vec3 vP, vN, vC; varying float vGlow, vF, vMode;
  ${COMMON}
  #ifdef BEND
    uniform vec4 uBend; uniform float uBeat;
  #endif
  #if defined(SHOAL) || defined(JELLY)
    attribute vec2 aSwim;   // one of many: how hard it is turning, and where it is in its beat
  #endif
  #if defined(BEND) || defined(SHOAL)
    // A swimmer facing +x, about 1.6 long, with a living spine. bend: arch up, turn to +z, tail beat up-down, tail beat side-side.
    vec2 arc(float k, float x) { return abs(k) < 1e-3 ? vec2(x, 0.0) : vec2(sin(k * x), 1.0 - cos(k * x)) / k; }
    void flex(inout vec3 p, inout vec3 n, vec4 bend, float beat) {
      float t = smoothstep(0.45, -1.0, p.x), amp = t * t, ph = beat + p.x * 1.7;   // the wave runs head to tail and grows
      p.y -= step(0.001, bend.z) * 0.3 * smoothstep(-0.6, -0.35, p.x) * max(0.0, abs(p.z) - 0.22) * sin(beat * 0.5);   // flippers only: the flukes keep one clean beat
      float a = bend.x * p.x + bend.z * amp * 1.7 * cos(ph), ca = cos(a), sa = sin(a); vec2 c = arc(bend.x, p.x);
      p = vec3(c.x - p.y * sa, c.y + p.y * ca + bend.z * amp * sin(ph), p.z); n = vec3(n.x * ca - n.y * sa, n.x * sa + n.y * ca, n.z);
      float b = bend.y * p.x + bend.w * amp * 1.7 * cos(ph), cb = cos(b), sb = sin(b); c = arc(bend.y, p.x);
      p = vec3(c.x - p.z * sb, p.y, c.y + p.z * cb + bend.w * amp * sin(ph)); n = vec3(n.x * cb - n.z * sb, n.y, n.x * sb + n.z * cb);
    }
  #endif
  // How awake a part of the city is, from its glow number (city.ts). 1 for everything else.
  float awake(float g) { return g > 2.95 ? smoothstep(0.0, 0.06, uShip - (g - 3.0)) : g > 2.25 ? smoothstep(0.0, 0.3, uShip) : g > 1.5 ? uCity : 1.0; }
  varying float vWake;
  #ifdef WORN
    varying vec3 vAt;
  #endif
  void main() {
    vec3 at = position, nn = normal;
    #ifdef WORN
      vAt = position;
    #endif
    #ifdef BEND
      if (aAux.x > 0.0) flex(at, nn, uBend, uBeat);   // the grey box stays stiff: that is the joke, and the lesson
    #endif
    #ifdef SHOAL
      at *= 4.0; flex(at, nn, vec4(0.0, aSwim.x, 0.0, 0.3), aSwim.y); at *= 0.25;   // small fish are drawn a quarter of the size
    #endif
    #ifdef JELLY
      // The bell snaps shut and drifts open; everything under it follows late, more the further down it hangs.
      float low = max(-at.y, 0.0), squeeze = max(0.0, sin(aSwim.y - low * 3.0)); squeeze *= squeeze;
      at.xz *= 1.0 - squeeze * (at.y > -0.08 ? 0.24 * smoothstep(0.14, -0.03, at.y) : 0.14); at.y += 0.035 * squeeze * smoothstep(-0.3, 0.1, at.y);
      at.x += 0.1 * low * sin(aSwim.y * 0.6 - low * 7.0); at.z += 0.08 * low * cos(aSwim.y * 0.45 - low * 6.0);
    #endif
    mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
      M = modelMatrix * instanceMatrix;
    #endif
    float f = flood((M * vec4(aCenter, 1.0)).xyz);
    float pop = f * (1.0 + 0.32 * sin(f * 3.14159));          // overshoot, then settle
    float s = aAux.x > 0.5 ? pop : aAux.x < -0.5 ? 1.0 - f : 1.0;
    vec4 w = M * vec4(aCenter + (at - aCenter) * s, 1.0);
    vWake = awake(aAux.y); if (aAux.y > 2.95) w.y -= 0.06 * (1.0 - vWake);   // an undrawn stretch of the kolam lies under the paving
    float sway = aAux.z * 1.15 * uPhys;
    w.x += sway * sin(uT * 1.1 + w.x * 1.3 + w.y * 0.9) * 0.55;
    w.z += sway * cos(uT * 0.9 + w.x) * 0.3;
    vP = w.xyz; vN = mat3(M) * nn; vC = color; vGlow = min(aAux.y, 1.0); vF = f; vMode = aAux.x;
    #ifdef USE_INSTANCING_COLOR
      vC *= instanceColor;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const WORLD_FRAG = /* glsl */ `
  uniform float uGloss;
  varying vec3 vP, vN, vC; varying float vGlow, vF, vMode, vWake;
  ${COMMON}${FOG}
  #ifdef WORN
    varying vec3 vAt;
    float shine = 1.0;
    ${NOISE}
    // Years at sea, in the submarine's own space: paint gone flat and patchy, chips down to rust, grime run down from them.
    vec3 wear(vec3 c, vec3 p, vec3 n) {
      float big = lumps(p * 2.7 + 7.0), fine = lumps(p * 11.0), grit = lumps(p * 34.0), run = lumps(vec3(p.x * 19.0, p.y * 1.5, p.z * 19.0) + 3.0), foot = smoothstep(0.3, -0.5, p.y);
      c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), 0.02 + 0.08 * big) * (0.86 + 0.2 * lumps(p * 5.0) + 0.08 * grit);
      c *= mix(vec3(1.0), vec3(0.50, 0.40, 0.44), smoothstep(0.52, 0.82, run) * (0.4 + 0.45 * foot) * (1.0 - 0.7 * abs(n.y)));
      // Chips are small and ragged, and gather in patches near the keel and the stern, where a hull gets knocked.
      float bare = fine * 0.5 + grit * 0.3 + big * 0.42 + 0.09 * foot + 0.05 * smoothstep(-0.3, -1.0, p.x), chip = smoothstep(0.885, 0.90, bare);
      c = mix(c, c * 0.68, smoothstep(0.80, 0.885, bare)); c = mix(c, mix(vec3(0.15, 0.055, 0.05), vec3(0.34, 0.12, 0.045), grit), chip * 0.9);
      shine = (0.5 - 0.3 * big) * (1.0 - chip);
      return c;
    }
  #else
    const float shine = 1.0;
  #endif
  void main() {
    vec3 N = normalize(vN), toCam = normalize(cameraPosition - vP);
    float f = abs(vMode) > 0.5 ? vF : flood(vP);
    if (vMode < -0.5) f = 0.0;
    float lum = dot(vC, vec3(0.3, 0.59, 0.11));
    vec3 alb = mix(vec3(0.30 + 0.16 * lum), vC, vMode < -0.5 ? uGloss : f);   // the player's box keeps its colour
    if (uHue != 0.0 && uGloss < 0.5) { vec3 ax = vec3(0.57735); float ch = cos(uHue); alb = clamp(alb * ch + cross(ax, alb) * sin(uHue) + ax * dot(ax, alb) * (1.0 - ch), 0.0, 1.0); }
    #ifdef WORN
      if (vMode > 0.0) alb = wear(alb, vAt, N);
    #endif
    alb *= mix(0.4, 1.0, vWake);   // a lamp that is out
    float under = smoothstep(0.02, -0.12, vP.y);
    // The poster's focus. Colour is pulled toward the water and dimmed with distance from the sub.
    float calm = uCalm * under * f * (1.0 - uGloss) * (vMode > 1.5 ? 0.0 : 1.0);
    float aside = smoothstep(0.7, 3.4, distance(vP, uLamp));
    alb = mix(alb, mix(vec3(dot(alb, vec3(0.3, 0.59, 0.11))) * vec3(0.72, 0.80, 1.30), alb, 0.42), calm);
    alb *= 1.0 - calm * mix(0.06, 0.34, aside);

    vec3 sun = mix(vec3(0.98), mix(vec3(0.98, 0.90, 1.0), vec3(1.12, 0.92, 0.80), uDawn), f) * 0.92;
    vec3 sky = mix(vec3(0.42), mix(vec3(0.40, 0.38, 0.66), vec3(0.58, 0.44, 0.52), uDawn), f);
    vec3 gnd = mix(vec3(0.24), vec3(0.27, 0.20, 0.42), f);
    float d = dot(N, uSun);
    vec3 col = alb * (mix(gnd, sky, N.y * 0.5 + 0.5) + sun * max(d * 0.72 + 0.28, 0.0) * (1.0 - 0.28 * under * clamp(-vP.y / 5.0, 0.0, 1.0)));

    // caustics: two crossing ripple nets, on upward faces, fading with depth
    float lit = max(N.y, 0.0) * under * (1.0 - smoothstep(0.6, 4.8, -vP.y)) * uLight * f;
    if (lit > 0.004) {   // walls and the deep floor skip the sums
    vec2 q = vP.xz * 3.1 + 0.6 * sin(vP.zx * 1.9 + uT * 0.5);
    float net = 1.0 - abs(sin(q.x + sin(q.y + uT * 0.8)) * 0.5 + sin(q.y * 1.13 - uT * 0.6 + sin(q.x * 0.9)) * 0.5);
    net = net * net; net = net * net; net = net * net;
    col += uShal * net * lit * 0.42; }

    col *= gloom(vP) * mix(vec3(1.0), uTint, 0.45 * under * (1.0 - uGloss) * (1.0 - uDawn));

    if (uGloss > 0.0) {
    vec3 h = normalize(uSun + toCam);
    col += uGloss * pow(max(dot(N, h), 0.0), 38.0) * 0.55 * shine * f * (0.4 + 0.6 * uLight);
    float rim = pow(1.0 - max(dot(N, toCam), 0.0), 3.0);
    col += uGloss * rim * waterAt(vP.y) * 0.35 * shine; }

    // the sub's headlamp: a cone of warm light with no shadow map
    vec3 L = vP - uLamp; float dist = length(L); L /= max(dist, 1e-3);
    float spot = smoothstep(0.80, 0.97, dot(L, uLampDir)) / (1.0 + dist * dist * 0.45);
    col += alb * vec3(1.0, 0.76, 0.42) * spot * max(dot(N, -L) * 0.6 + 0.4, 0.0) * uLampPow * uLight * 2.1;

    float on = vGlow * vWake * f * mix(0.35, 1.0, uLight);
    col = mix(col, vC * (1.0 + 0.12 * uJuice * sin(uT * 2.2 + vP.x * 3.0)), on);

    // From above, depth hides things faster: the reef's top shows, the floor is only a guess.
    // Haze: the first two units stay clear, then it thickens in slow drifting banks until far rock melts into the blue.
    float ff = flood(vP), away = inWater(vP, toCam), bank = 0.5 + 0.5 * sin(vP.x * 1.1 + uT * 0.12 + 1.3 * sin(vP.z * 0.9 - uT * 0.08) + vP.y * 1.9);
    float haze = max(away - 1.9, 0.0) * (0.06 + 0.13 * bank) * (1.0 - 0.6 * uCalm) * ff;
    float w = 1.0 - exp(-0.155 * (1.0 + 0.9 * uLonely) * away - haze - 0.62 * max(-vP.y, 0.0) * byTop(vP, toCam));
    vec3 water = waterAt(vP.y);
    water = mix(vec3(0.33 + 0.10 * (1.0 + vP.y / 5.4)), water, ff) * gloom(vP);
    col = mix(col, water, w * under * (1.0 - 0.55 * on));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
export const worldMaterial = (gloss = 0) => new ShaderMaterial({ vertexShader: WORLD_VERT, fragmentShader: WORLD_FRAG, vertexColors: true, uniforms: { ...U, uGloss: { value: gloss } } });
/** The submarine's bubble: frosted, so you see that something is lit in there and not what. Milky, scoured in patches, a soft
 *  highlight instead of a mirror. Pops in with the rest of the art. */
export const glassMaterial = () => new ShaderMaterial({
  uniforms: U, transparent: true,
  vertexShader: /* glsl */ `varying vec3 vP, vN, vAt; varying float vF; ${COMMON}
    void main() {
      vF = flood((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz); vec4 w = modelMatrix * vec4(position * vF * (1.0 + 0.32 * sin(vF * 3.14159)), 1.0);
      vP = w.xyz; vN = mat3(modelMatrix) * normal; vAt = position; gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `varying vec3 vP, vN, vAt; varying float vF; ${COMMON}${NOISE}
    void main() {
      if (vF < 0.01) discard;
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      float face = max(dot(N, V), 0.0), edge = pow(1.0 - face, 2.2), frost = 0.25 + 0.2 * lumps(vAt * 7.0) + 0.3 * lumps(vAt * 60.0), low = smoothstep(0.3, -0.15, vAt.y);
      vec3 col = mix(vec3(0.05, 0.13, 0.30), vec3(0.20, 0.42, 0.62), smoothstep(-0.5, 1.0, N.y)) * (0.8 + 0.4 * frost);
      col += vec3(0.42, 0.62, 0.78) * edge * 0.75;
      float pane = smoothstep(0.52, 0.8, dot(N, normalize(uSun + V * 0.5 + vec3(-0.2, 0.3, 0.0))));   // the sky, blurred by the frost
      col += vec3(0.42, 0.52, 0.58) * pane * (0.35 + 0.35 * frost);
      col = mix(col, vec3(0.10, 0.15, 0.13), low * smoothstep(0.35, 0.75, lumps(vAt * 12.0)) * 0.45);   // weed creeping up from the rim
      col *= mix(1.0, gloom(vP), 0.7);
      float glow = pow(face, 5.0) * (0.85 + 0.15 * sin(uT * 1.7) * (0.5 + frost));
      col = mix(col, vec3(1.0, 0.56, 0.17), glow * (0.22 + 0.4 * uLight));   // something is running in there
      gl_FragColor = vec4(col, 0.80 + 0.12 * frost + 0.1 * edge);
      #include <colorspace_fragment>
    }`,
});
/** The same clay after a long working life: the submarine. */
export const wornMaterial = () => { const m = worldMaterial(1); m.defines = { WORN: '' }; return m; };
/** The same clay for many small swimmers at once. Each needs its own aSwim. */
export const shoalMaterial = (kind: 'SHOAL' | 'JELLY') => { const m = worldMaterial(); m.defines = { [kind]: '' }; return m; };
/** The same clay on a body that can bend. */
export const bendMaterial = () => { const m = worldMaterial(); m.defines = { BEND: '' }; m.uniforms.uBend = { value: new Vector4(0, 0, 0, 0) };   /* why: a bare Vector4 starts with w = 1, a full side-to-side beat */ m.uniforms.uBeat = { value: 0 }; return m; };

/** Walls of water seen from inside only, so whichever sides are far away give the volume a body.
 *  aK: 0 bottom, 1 surface. */
export const backMaterial = () => new ShaderMaterial({
  uniforms: U,
  vertexShader: /* glsl */ `attribute float aK; varying vec3 vP; ${COMMON}
    void main() { vec3 p = position; p.y = mix(p.y, wave(p.xz), aK); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: /* glsl */ `varying vec3 vP; ${COMMON}
    void main() {
      vec3 g = vec3(0.33 + 0.10 * (1.0 + vP.y / 5.4));
      gl_FragColor = vec4(mix(g, waterAt(vP.y), flood(vP)) * gloom(vP), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** The cut glass faces, seen from outside only: a faint sheet and a bright line along the waterline. */
export const faceMaterial = () => new ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `attribute float aK; varying vec3 vP; varying float vTop; ${COMMON}
    void main() { vec3 p = position; float t = wave(p.xz); p.y = mix(min(p.y, t), t, aK); vTop = t - p.y; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: /* glsl */ `varying vec3 vP; varying float vTop; ${COMMON}
    void main() {
      float line = smoothstep(0.075, 0.0, vTop);
      float a = (0.05 + 0.08 * exp(-vTop)) * smoothstep(0.0, 0.1, uCalm) + 0.55 * line;   // a sheet of glass from outside, only a waterline from within
      gl_FragColor = vec4(mix(vec3(0.75), mix(vec3(0.62, 0.86, 1.0), vec3(1.0, 0.9, 0.88), uDawn), flood(vP)), a);
      #include <colorspace_fragment>
    }`,
});

/** The sea surface. aShore: 0 open water .. 1 at the beach. */
export const topMaterial = () => new ShaderMaterial({
  uniforms: U, side: DoubleSide, transparent: true,
  vertexShader: /* glsl */ `attribute float aShore; varying vec3 vP, vN; varying float vS, vH; ${COMMON}
    float h(vec2 p) { return wave(p) * (1.0 - 0.6 * aShore); }
    void main() {
      vec3 p = position; p.y = h(p.xz);
      vN = normalize(vec3(h(p.xz - vec2(0.06, 0.0)) - h(p.xz + vec2(0.06, 0.0)), 0.12, h(p.xz - vec2(0.0, 0.06)) - h(p.xz + vec2(0.0, 0.06))));
      vP = p; vS = aShore; vH = p.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */ `varying vec3 vP, vN; varying float vS, vH; ${COMMON}
    uniform vec4 uTouch[7]; uniform vec3 uSplash;
    void main() {
      vec3 N = normalize(vN), toCam = normalize(cameraPosition - vP);
      // Small ripples. The swell alone is so smooth that it reads as cloth.
      vec2 p = vP.xz, q = p + 0.09 * sin(p.yx * 5.3 + uT * 0.4), g = vec2(0.0);
      float px = length(fwidth(p)), crest = 0.0, wet = 0.0;
      g += vec2(0.8, 0.6) * cos(dot(q, vec2(0.8, 0.6)) * 21.0 + uT * 1.9) + vec2(-0.5, 0.86) * cos(dot(q, vec2(-0.5, 0.86)) * 27.0 + uT * 2.3) + vec2(0.96, -0.28) * cos(dot(q, vec2(0.96, -0.28)) * 34.0 - uT * 2.6);
      g *= 0.075 * smoothstep(0.09, 0.02, px);
      // Rings round everything that stands or floats in it.
      for (int i = 0; i < 7; i++) {
        vec4 o = uTouch[i]; vec2 a = p - o.xy; float l2 = max(dot(o.zw, o.zw), 1e-6);
        a -= o.zw * clamp(dot(a, o.zw) / l2, -1.0, 1.0);
        float d = length(a) + 1e-4, k = exp(-5.5 * d) * smoothstep(0.75, 0.35, d), ph = d * 44.0 - uT * 3.4 + float(i) * 1.7;
        g += a / d * cos(ph) * k * 0.34; crest += smoothstep(0.55, 1.0, sin(ph)) * k; wet = max(wet, smoothstep(0.085, 0.05, d));
      }
      { vec2 a = p - uSplash.xy; float d = length(a) + 1e-4, k = exp(-pow((d - uSplash.z * 0.75) * 5.0, 2.0)) * exp(-uSplash.z * 0.9); g += a / d * cos(d * 30.0 - uSplash.z * 20.0) * k * 0.7; crest += k * smoothstep(0.2, 1.0, sin(d * 30.0 - uSplash.z * 20.0)); }
      g *= uPhys; N = normalize(N + vec3(-g.x, 0.0, -g.y)); crest *= uPhys;
      vec3 mid = mix(uMid, uShal, 0.38);
      float r = length(vP.xz + 3.0), s = vP.x - vP.z;
      // the foam line runs up the beach and slides back with each swell
      float wob = 0.03 * sin(s * 6.0 + uT * 0.6) + 0.10 * sin(r * 3.3 + uT * 1.2 + 0.8 * sin(s * 0.8)) * uPhys;
      vec3 col = mix(mid, uShal, smoothstep(0.35, 0.9, vS + wob));
      col = mix(col, mix(uShal, vec3(1.0), 0.6), smoothstep(0.03, 0.13, vH) * 0.7);
      col *= 0.72 + 0.42 * max(dot(N, uSun), 0.0);
      col += pow(max(dot(N, normalize(uSun + toCam)), 0.0), 60.0) * 0.5;
      col = mix(col, vec3(0.86, 0.97, 1.0), clamp(crest * 0.55 + wet * 0.35, 0.0, 0.7));
      col = mix(col, mix(vec3(0.40, 0.42, 0.95), vec3(1.0, 0.62, 0.60), uDawn), 0.30 * pow(1.0 - abs(dot(N, toCam)), 3.0) + 0.10 * uDawn);
      col = mix(col, vec3(1.0), smoothstep(0.84, 0.92, vS + wob) * 0.9);
      // Look straight down and you see in; look along it and it is a mirror. Foam and crests stay solid.
      float into = smoothstep(0.22, 0.85, abs(dot(N, toCam))), a = 1.0 - 0.72 * into;
      a = max(a, max(smoothstep(0.84, 0.92, vS + wob), clamp(crest * 0.6 + smoothstep(0.05, 0.13, vH) * 0.45, 0.0, 1.0)));
      if (!gl_FrontFacing) { col = uShal * 0.95; a = 1.0; }
      gl_FragColor = vec4(mix(vec3(0.40 + 0.06 * N.x), col, flood(vP)), a);
      #include <colorspace_fragment>
    }`,
});

/** Evening rays, each one unbroken line of light: it leaves the sun, skims past the mountain, meets
 *  the sea and carries on below in the same heading, bent steeper as water does. Ending only.
 *  aT: 0 sun .. 1 surface .. 2 deep. aU: -1..1 across. aE: where it enters the sea. */
export const rayMaterial = () => new ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  vertexShader: /* glsl */ `attribute float aT, aU, aW; attribute vec3 aE; varying vec3 vP; varying float vT, vU, vS; ${COMMON}
    void main() {
      vec3 d = aE - uSunPos, deep = normalize(vec3(normalize(d.xz) * 0.62, -1.0).xzy);
      vec3 p = aT < 1.0 ? mix(uSunPos, aE, aT) : aE + deep * (aT - 1.0) * 4.6;
      vec3 side = normalize(cross(mix(normalize(d), deep, smoothstep(0.9, 1.1, aT)), cameraPosition - p));
      p += side * aU * aW * (0.25 + 0.75 * min(aT, 1.0) + 0.5 * max(aT - 1.0, 0.0));
      vP = p; vT = aT; vU = aU; vS = 0.7 + 0.3 * sin(uT * 0.3 + aE.x * 5.0 + aE.z * 3.0);
      // Under water it is pulled toward the eye, so the sea's own surface does not cut the ray in two.
      vec4 v = viewMatrix * vec4(p, 1.0); v.xyz *= 1.0 + 1.5 * smoothstep(0.97, 1.0, aT) * smoothstep(1.5, 1.2, aT) / v.z;
      gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: /* glsl */ `varying vec3 vP; varying float vT, vU, vS; ${COMMON}
    void main() {
      float wall = max(abs(vP.x), abs(vP.z)), across = (1.0 - vU * vU) * (1.0 - vU * vU);
      float air = 0.05 + 0.06 * smoothstep(0.05, 0.5, vT), water = 0.13 * pow(max(2.0 - vT, 0.0), 1.5) * smoothstep(3.0, 2.7, wall);
      float a = across * vS * mix(air, water, smoothstep(0.98, 1.02, vT)) * uLight * uDawn;
      gl_FragColor = vec4(mix(vec3(1.0, 0.70, 0.36), vec3(1.0, 0.84, 0.66), smoothstep(0.9, 1.2, vT)) * a, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** The evening glow: one quad facing you, just in front of the sun so the disc melts into it. */
export const haloMaterial = () => new ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending,
  vertexShader: /* glsl */ `varying vec2 vU; ${COMMON}
    void main() { vU = position.xy * 2.0; vec4 v = viewMatrix * vec4(uSunPos, 1.0); v.z += 0.45; v.xy += position.xy * 6.0; gl_Position = projectionMatrix * v; }`,
  fragmentShader: /* glsl */ `varying vec2 vU; ${COMMON}
    void main() {
      float r = length(vU), out_ = max(1.0 - r, 0.0);
      float a = (0.12 * exp(-pow(r / 0.24, 2.0)) + 0.1 * pow(out_, 3.0)) * uLight * uDawn;
      gl_FragColor = vec4(vec3(1.0, 0.60, 0.18) * a, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** The headlamp's and lighthouse's visible cones. aK is the baked fade. */
export const beamMaterial = (color: string, power: number, clip = true) => new ShaderMaterial({
  uniforms: { ...U, uC: { value: c(color) }, uP: { value: power } },
  transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  vertexShader: /* glsl */ `attribute float aK; varying float vK; varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); float f = abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz))); vK = aK * f * f; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uP; varying float vK; varying vec3 vP; ${COMMON}
    void main() {
      float a = vK * uP * uLight * ${clip ? 'uLampPow' : '1.0'};
      ${clip ? 'if (max(abs(vP.x), abs(vP.z)) > 3.0) discard;' : ''}
      gl_FragColor = vec4(uC * a, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Bubbles, plankton, sparks. aP: size, alpha, kind (0 ring, 1 soft dot). */
export const pointMaterial = () => new ShaderMaterial({
  uniforms: { ...U, uPx: { value: 800 } }, transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `attribute vec3 aP, aTint; uniform float uPx; varying vec2 vA; varying vec3 vT;
    void main() { vA = aP.yz; vT = aTint; vec4 v = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = aP.x * uPx / -v.z; }`,
  fragmentShader: /* glsl */ `varying vec2 vA; varying vec3 vT;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vA.x < 0.01) discard;
      float ring = smoothstep(1.0, 0.85, r) * (0.22 + 0.78 * smoothstep(0.45, 0.85, r)) + smoothstep(0.24, 0.1, distance(gl_PointCoord, vec2(0.34, 0.32)));
      float dot_ = (1.0 - r) * (1.0 - r) + smoothstep(0.35, 0.2, r);
      gl_FragColor = vec4(vT, (vA.y > 1.5 ? pow(1.0 - r, 2.2) : min(mix(ring, dot_, vA.y), 1.0)) * vA.x);
      #include <colorspace_fragment>
    }`,
});

/** Studio backdrop: grey, violet, navy with depth, pink at the end. Full-screen, drawn first. */
export const skyMaterial = () => new ShaderMaterial({
  uniforms: { ...U, uArtBg: { value: 1 } }, depthWrite: false,
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
  fragmentShader: /* glsl */ `uniform float uArtBg; uniform vec2 uSunUv; varying vec2 vUv; ${COMMON}
    void main() {
      float y = vUv.y;
      vec3 v = mix(vec3(0.150, 0.082, 0.690), vec3(0.070, 0.038, 0.445), smoothstep(0.15, 1.0, y));
      vec3 n = mix(vec3(0.022, 0.018, 0.150), vec3(0.008, 0.008, 0.065), y);
      vec3 p = mix(vec3(0.92, 0.42, 0.40), vec3(0.50, 0.19, 0.27), smoothstep(0.1, 1.0, y));
      p = mix(p, vec3(0.98, 0.52, 0.30), 0.75 * exp(-5.0 * pow(length((vUv - uSunUv) * vec2(1.3, 1.0)), 2.0)));
      n *= 1.0 - 0.8 * uLonely;
      vec3 g = mix(vec3(0.155), vec3(0.09), y);
      vec3 col = mix(mix(g, mix(v, n, uDeep), uArtBg), p, uDawn);
      col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;   // hides banding
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Soft shadow under the block, so it stands somewhere. */
export const shadowMaterial = () => new ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 vUv; void main() { vec2 q = abs(vUv - 0.5) * 2.0; float d = length(max(q - 0.42, 0.0)) / 0.58; float a = 1.0 - smoothstep(0.0, 1.0, d); gl_FragColor = vec4(0.03, 0.0, 0.10, a * a * 0.45); }`,
});
