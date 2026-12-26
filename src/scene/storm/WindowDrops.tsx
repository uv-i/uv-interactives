'use client';

import { openWater } from '@/scene/cameraStore';
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Effect } from 'postprocessing';
import { Uniform } from 'three';
import { storm } from '@/scene/storm/stormState';

/**
 * Rain on the window: the scene is seen through a pane of glass with water
 * beads sitting on it and a few drops running down.
 *
 * How: each drop is a tiny lens. Inside a drop we sample the scene at an offset
 * (pointing back through the drop's centre), which flips and squeezes the image
 * the way real water does. A highlight on one side makes it read as wet.
 *
 * why a post-process effect and not DOM/CSS drops: real refraction needs the
 * rendered scene as a texture, which only the composer has. CSS drops would be
 * flat stickers. Cost: one extra texture read per pixel, no loops.
 */
const fragment = /* glsl */ `
  uniform float uAmount;
  uniform float uTime;

  float h21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Beads that sit still, swell, and dry out. xy = lens normal, z = coverage.
  vec3 beads(vec2 uv, float scale, float t) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r1 = h21(id);
    float r2 = h21(id + 71.7);
    if (r1 < 0.58) return vec3(0.0);            // most cells stay dry
    float life = fract(t * 0.035 * (0.6 + r2) + r1 * 9.0);
    // r2 squared: mostly fine beads, the odd fat one
    float size = (0.07 + 0.26 * r2 * r2) * smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.7, life);
    vec2 d = f - (vec2(r2, fract(r1 * 7.3)) - 0.5) * 0.5;
    float m = smoothstep(size, size * 0.55, length(d));
    return vec3(d / max(size, 0.001) * m, m);
  }

  // Drops that run down the glass and leave a thin trail above them.
  vec3 runners(vec2 uv, float t) {
    vec2 cell = vec2(9.0, 1.4);
    float colId = floor(uv.x * cell.x);
    float rc = h21(vec2(colId, 3.1));
    // uneven slide: stalls, then lets go (derivative stays positive)
    float slide = t * (0.05 + 0.11 * rc) + 0.035 * sin(t * 0.9 + rc * 40.0);
    vec2 g = vec2(uv.x * cell.x, uv.y * cell.y + slide + rc * 13.0);
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = h21(id + 19.3);
    if (r < 0.62) return vec3(0.0);
    float x = (r - 0.5) * 0.5 + sin(g.y * 5.0 + r * 6.28) * 0.07;
    // back to screen units so the head is round, not stretched by the tall cell
    vec2 d = vec2((f.x - x) / cell.x, (f.y + 0.3) / cell.y);
    float rad = 0.011 + 0.008 * r;
    float head = smoothstep(rad, rad * 0.5, length(d));
    float trail = smoothstep(rad * 0.45, 0.0, abs(d.x))
                * smoothstep(0.0, 0.02, d.y) * smoothstep(0.42, 0.02, d.y);
    vec2 n = d / rad * head + vec2(d.x / rad, 0.0) * trail * 0.5;
    return vec3(n, max(head, trail * 0.45));
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    if (uAmount < 0.01) { outputColor = inputColor; return; }
    vec2 p = vec2(uv.x * aspect, uv.y);
    // why one bead layer, not two: a second (large) layer cost ~2 fps and its
    // fat drops read as soap bubbles, not rain.
    vec3 a = beads(p, 15.0, uTime);
    vec3 c = runners(p, uTime);
    vec2 n = a.xy + c.xy;
    float m = clamp(a.z + c.z, 0.0, 1.0) * uAmount;

    vec3 col = texture2D(inputBuffer, uv - n * 0.03 * uAmount).rgb;
    // wet highlight from the upper left, thin dark rim opposite
    float lit = clamp(dot(n, vec2(-0.6, 0.8)), -1.0, 1.0);
    col += vec3(0.55, 0.65, 0.9) * max(lit, 0.0) * m * 0.07;
    col *= 1.0 - max(-lit, 0.0) * m * 0.12;
    outputColor = vec4(col, inputColor.a);
  }
`;

class WindowDropsEffect extends Effect {
  constructor() {
    super('WindowDropsEffect', fragment, {
      uniforms: new Map<string, Uniform>([
        ['uAmount', new Uniform(0)],
        ['uTime', new Uniform(0)],
      ]),
    });
  }
}

/** Must be the FIRST effect in the composer: it re-reads the raw scene buffer
 *  and ignores inputColor, so anything placed before it would be thrown away. */
export function WindowDrops() {
  const effect = useMemo(() => new WindowDropsEffect(), []);
  useFrame((_, dt) => {
    // behind page content the drops are only noise: nearly gone on open water
    // ...except during the wash after a cut, when they run down fast and heavy
    effect.uniforms.get('uAmount')!.value = storm.amount * Math.max(1 - 0.85 * openWater.amount, storm.wash);
    effect.uniforms.get('uTime')!.value += dt * (1 + 5 * storm.wash);
  });
  return <primitive object={effect} dispose={null} />;
}
