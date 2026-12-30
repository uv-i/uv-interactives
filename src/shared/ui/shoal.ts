/**
 * The animals behind the pages: the same 3D models as in the dive, on one see-through canvas that stays in the window while the page scrolls.
 * Depth comes from three things: a real camera (far ones are smaller and scroll slower), haze (they fade into the page's own blue), and overlap.
 * Loaded by Swim.tsx once the page is ready, never before. Movement is in life.ts.
 */
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, NoBlending, PerspectiveCamera, Quaternion, Scene, ShaderMaterial, Vector3, WebGLRenderer, type BufferGeometry } from 'three';
import { buildBanner, buildBellJelly, buildGolden, buildSpotJelly, buildSweetlips } from '@/dive/fish';
import { calm } from '@/dive/calm';
import { buildHammerhead, buildShark, buildTurtle, buildWhale } from '@/dive/giants';
import { FLEX } from '@/dive/shaders';
import { EYE, isJelly, spawn, step, type Animal, type Kind, type Sea } from './life';

const U = { uT: { value: 0 }, uDeep: { value: 10 }, uSun: { value: new Vector3(-0.42, 0.86, 0.36).normalize() }, uFar: { value: new Color('#3454b8') } };
/** uK: small fish are modelled a quarter of the size the spine expects. */
const water = (how: 'SWIM' | 'JELLY' | 'STIFF', k = 1) => new ShaderMaterial({
  defines: { [how]: '' }, uniforms: { ...U, uK: { value: k } }, vertexColors: true, blending: NoBlending,
  vertexShader: /* glsl */ `
    attribute vec3 aAux; attribute vec4 aBend; attribute float aBeat; uniform float uK, uT; varying vec3 vP, vN; centroid varying vec3 vC; varying float vGlow;
    ${FLEX}
    float shut(float b) { float u = fract(b); return u < 0.24 ? pow(sin(u / 0.24 * 1.5708), 2.0) : u < 0.8 ? pow(cos((u - 0.24) / 0.56 * 1.5708), 2.0) : 0.0; }
    void main() {
      vec3 at = position, nn = normal;
      #ifdef SWIM
        at *= uK; flex(at, nn, aBend, aBeat); at /= uK;
      #endif
      #ifdef JELLY
        // The rim pulls in and the bell grows tall, then it spreads flat and wide. The squeeze runs on down the arms, late, and they trail behind the way it goes.
        float low = max(-at.y - 0.05, 0.0), s = shut(aBeat - low * 0.32) * aBend.w, rim = smoothstep(0.14, -0.03, at.y);
        at.xz *= 1.0 + 0.1 * rim - 0.46 * s * rim; at.y *= 1.0 + 0.3 * s; at.y -= low * 0.35 * aBend.y;
        at.xz -= aBend.xz * low * (0.5 + low) * 1.5; at.x += 0.07 * low * sin(uT * 1.1 - low * 7.0 + aBeat); at.z += 0.07 * low * cos(uT * 0.9 - low * 6.0 + aBeat);
      #endif
      if (aAux.x < -0.5) at = vec3(0.0);   // the dive's grey boxes are not wanted here
      vec4 w = instanceMatrix * vec4(at, 1.0); vP = w.xyz; vN = mat3(instanceMatrix) * nn; vC = color; vGlow = min(aAux.y, 1.0);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uT, uDeep; uniform vec3 uSun, uFar; varying vec3 vP, vN; centroid varying vec3 vC; varying float vGlow;
    void main() {
      vec3 N = normalize(vN), V = cameraPosition - vP; float away = length(V); V /= away;
      float deep = clamp(-vP.y / uDeep, 0.0, 1.0), d = max(dot(N, uSun), 0.0);
      vec3 col = vC * (mix(vec3(0.07, 0.06, 0.2), vec3(0.3, 0.42, 0.66), N.y * 0.5 + 0.5) + vec3(0.95, 0.95, 0.88) * d * (1.0 - 0.45 * deep));
      vec2 q = vP.xz * 2.2 + vP.y * 0.7; float net = sin(q.x + sin(q.y + uT * 0.8)) * sin(q.y * 1.1 - uT * 0.6 + sin(q.x * 0.9));   // light from the surface, moving over their backs
      col += vC * vec3(0.7, 0.95, 1.0) * smoothstep(0.55, 0.95, abs(net)) * max(N.y, 0.0) * 0.55 * (1.0 - deep);
      col += vec3(0.16, 0.34, 0.62) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.55;
      col = mix(col, vC * vec3(0.75, 1.05, 1.35), vGlow * 0.8);
      col = max(mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, 1.35), 0.0) * vec3(0.92, 1.0, 1.12);   // the haze and the limit below both grey it
      float near = exp(-max(away - 11.0, 0.0) * 0.06);
      col = mix(uFar * (1.0 - 0.6 * deep), col, near);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722)); col *= 0.17 * (1.0 - exp(-lum / 0.17)) / max(lum, 1e-4);   // never so bright that the cream text over it is hard to read
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
      gl_FragColor *= mix(0.25, 1.0, near);   // the page itself shows through: that is the haze
    }`,
});

interface Cast { mesh: InstancedMesh; kind: Kind; fin?: number }
const BUILD: [Kind, () => BufferGeometry, 'SWIM' | 'JELLY', number, number][] = [
  ['golden', buildGolden, 'SWIM', 4, 24], ['sweetlips', buildSweetlips, 'SWIM', 4, 39], ['banner', buildBanner, 'SWIM', 4, 21], ['shark', buildShark, 'SWIM', 1, 1],
  ['jelly', buildBellJelly, 'JELLY', 1, 4], ['spotjelly', buildSpotJelly, 'JELLY', 1, 4], ['hammerhead', buildHammerhead, 'SWIM', 1, 1], ['whale', buildWhale, 'SWIM', 1, 1],
];
const breathe = () => new Promise<void>((r) => setTimeout(r, 12));

/** One renderer for the whole visit: each page borrows it, so moving between pages builds nothing again. */
let made: Promise<Stage> | undefined;
type Stage = Awaited<ReturnType<typeof make>>;
export const shoal = () => (made ??= make());

async function make() {
  const canvas = document.createElement('canvas'); canvas.className = 'sea-shoal';
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }), scene = new Scene(), cam = new PerspectiveCamera(40, 1, 1, 60), cast: Cast[] = [];
  gl.setClearColor(0, 0); await breathe();
  const add = (kind: Kind, g: BufferGeometry, m: ShaderMaterial, n: number, fin?: number) => {
    g.deleteAttribute('aCenter'); g.setAttribute('aBend', new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage)); g.setAttribute('aBeat', new InstancedBufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage));
    const mesh = new InstancedMesh(g, m, n); mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(DynamicDrawUsage); scene.add(mesh); cast.push({ mesh, kind, fin });
  };
  for (const [kind, build, how, k, n] of BUILD) { add(kind, build(), water(how, k), n); await breathe(); }
  await breathe(); const t = await calm(buildTurtle()); await breathe(); const still = water('STIFF'); add('turtle', t.body, still, 1); add('turtle', t.fin, still, 2, 1); await breathe();

  const f = new Vector3(), up = new Vector3(), side = new Vector3(), at = new Vector3(), M = new Matrix4(), F = new Matrix4(), q = new Quaternion(), pose = new Group();
  /** Stands an animal in the world: nose along +x, back up, rolled into its turn. */
  const place = (a: Animal) => {
    if (isJelly(a.kind)) { up.set(a.lean[0], 1, a.lean[1]).normalize(); q.setFromUnitVectors(f.set(0, 1, 0), up); return M.compose(at.set(a.x, a.y, a.z), q, side.setScalar(a.size)); }
    const c = Math.cos(a.pitch); f.set(Math.cos(a.yaw) * c, Math.sin(a.pitch), Math.sin(a.yaw) * c); side.set(-Math.sin(a.yaw), 0, Math.cos(a.yaw)); up.crossVectors(side, f); up.addScaledVector(side, a.roll).normalize(); side.crossVectors(f, up);
    return M.makeBasis(f, up, side).scale(at.setScalar(a.size)).setPosition(a.x, a.y, a.z);
  };
  const life = (all: Animal[], t: number) => {
    U.uT.value = t; const tanV = Math.tan((cam.fov * Math.PI) / 360), tanH = tanV * cam.aspect;
    for (const { mesh, kind, fin } of cast) {
      const bend = mesh.geometry.getAttribute('aBend') as InstancedBufferAttribute, beat = mesh.geometry.getAttribute('aBeat') as InstancedBufferAttribute, max = beat.count; let n = 0;
      for (const a of all) {
        if (a.kind !== kind || n >= max) continue; const d = cam.position.z - a.z, r = a.long + 0.6;
        if (Math.abs(a.y - cam.position.y) > tanV * d + r * (isJelly(kind) ? 2.5 : 1) || Math.abs(a.x - cam.position.x) > tanH * d + r) continue;   // out of the picture
        place(a);
        if (fin) { for (const i of [0, 1]) { const b = 0.62 * Math.sin(a.beat); pose.position.set(0.1, -0.005, i ? -0.1 : 0.1); pose.rotation.set(i ? Math.PI - b : b, 0.42 * Math.cos(a.beat) * (i ? -1 : 1), 0); pose.updateMatrix(); mesh.setMatrixAt(n++, F.multiplyMatrices(M, pose.matrix)); } continue; }
        mesh.setMatrixAt(n, M); beat.setX(n, a.beat);
        const whale = kind === 'whale', curl = Math.max(-0.95, Math.min(0.95, (a.rate / Math.max(a.speed, 0.15)) * a.long * 0.5));   // the body lies along the path it is swimming
        if (isJelly(kind)) bend.setXYZW(n, a.vx, Math.max(-0.4, a.vy), a.vz, Math.min(1, a.push)); else if (whale) bend.setXYZW(n, Math.abs(curl) * 0.35 + a.lift * 1.5, 0, 0.05 + 0.13 * a.push, 0); else bend.setXYZW(n, 0, curl, 0, mesh.count > 1 || a.long < 1 ? 0.12 + 0.24 * Math.min(1.3, a.push) : 0.09 + 0.12 * a.push);
        n++;
      }
      mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; bend.needsUpdate = true; beat.needsUpdate = true; }
    }
    gl.render(scene, cam);
  };

  /** Bring this page's sea to life. Returns how to stop it. */
  const start = (host: HTMLElement, still: boolean) => {
    const px = innerWidth <= 700 ? 70 : 100, sea: Sea = { half: 0, deep: 0, eye: 0 }; let W = 0, H = 0, sharp = Math.min(2, devicePixelRatio || 1), raf = 0, last = 0, t = 40, slow = 0, frames = 0, all: Animal[] = [];
    host.appendChild(canvas); canvas.dataset.on = '';
    const fit = () => {
      const w = host.clientWidth, h = Math.min(innerHeight, host.clientHeight); sea.half = w / 2 / px; sea.deep = host.clientHeight / px; U.uDeep.value = sea.deep;
      if (w === W && Math.abs(h - H) < 90 && H) return;   // a phone's address bar sliding away is not a new size
      W = w; H = h; gl.setPixelRatio(sharp); gl.setSize(W, H, false); canvas.style.height = `${H}px`; cam.aspect = W / H; cam.fov = (Math.atan(H / px / 2 / EYE) * 360) / Math.PI; cam.updateProjectionMatrix();
    };
    const look = () => { const down = Math.max(0, Math.min(host.clientHeight - H, -host.getBoundingClientRect().top)); sea.eye = -(down + H / 2) / px; cam.position.set(0, sea.eye, EYE); };
    fit(); look(); all = spawn(sea); for (let i = 0; i < 45; i++) step(all, sea, 0.1, (t += 0.1));   // already swimming when you arrive
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame); const gap = now - last; last = now; const box = host.getBoundingClientRect(); if (box.bottom < 0 || box.top > innerHeight) return;
      if (gap < 200 && ++frames > 30) { slow += gap; if (frames === 120) { if (slow / 90 > 21 && sharp > 0.7) { sharp *= 0.75; H = 0; } frames = 0; slow = 0; } }   // too much for this machine: fewer pixels
      if (frames % 30 === 0) fit(); look(); const dt = Math.min(0.05, gap / 1000); step(all, sea, dt, (t += dt)); life(all, t);
    };
    const redraw = () => { fit(); look(); life(all, t); };
    if (still) { redraw(); addEventListener('scroll', redraw, { passive: true }); addEventListener('resize', redraw); } else raf = requestAnimationFrame((n) => { last = n; frame(n); });
    return { all, stop: () => { cancelAnimationFrame(raf); removeEventListener('scroll', redraw); removeEventListener('resize', redraw); if (canvas.parentElement === host) canvas.remove(); } };
  };
  return { start, points: () => cast.map((c) => [c.kind, c.mesh.geometry.getAttribute('position').count]) };
}
