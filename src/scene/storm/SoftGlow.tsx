'use client';

import { useEffect, useMemo } from 'react';
import { AdditiveBlending, Color, ShaderMaterial } from 'three';

const vert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    // Brightest where the sphere faces the camera, zero at its outline.
    // That falloff is what makes it read as light in air instead of a disc.
    float f = pow(max(dot(normalize(vN), normalize(vV)), 0.0), 3.0);
    gl_FragColor = vec4(uColor, f * uOpacity);
  }
`;

/**
 * A soft ball of light: an additive sphere whose brightness falls to nothing
 * at the edge. Use it around anything that should look like a light source.
 *
 * why not a plain transparent sphere: uniform opacity gives a hard-edged
 * circle (it looked like a sticker on the castle and the volcanoes).
 * Rejected: a billboard sprite with a gradient texture — same look, but needs
 * a texture and faces-camera maths; this is one small shader.
 */
export function SoftGlow({
  radius,
  color,
  opacity = 0.5,
  position,
}: {
  radius: number;
  color: string;
  opacity?: number;
  position?: [number, number, number];
}) {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: opacity } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [color, opacity],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  return (
    // layer 2 keeps it out of the ocean's top-down foam prepass
    <mesh ref={(self) => { if (self) self.layers.set(2); }} position={position} material={mat} renderOrder={4}>
      <sphereGeometry args={[radius, 16, 12]} />
    </mesh>
  );
}
