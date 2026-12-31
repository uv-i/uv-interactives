/**
 * The studio the ocean is being made in: what the home page opens on.
 * Its light was worked out once in Blender and saved as one picture (art/styleframes/studio-source/blender: bake.py,
 * light.py, pack.py), so a phone only has to draw a photo stuck on shapes: no lamps, no shadows, one draw call and five screens.
 * why it stands around the block instead of the block being shrunk into it: the block's shaders think in world positions.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, ShaderMaterial, SRGBColorSpace, Texture, Vector2, Vector3, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { breathe } from './calm';
import { SKY, U } from './shaders';
import { smooth } from './sim';

/** Block units to a metre of room, and how far the room is turned so the block shows its front to the opening camera. */
const K = 6.95, TURN = -0.28;
/** Blender's axes (z up) to ours. */
const at = (x: number, y: number, z: number) => new Vector3(x, z, -y);
/** The opening shot. H is the height of the view in metres. */
const SHOT = { yaw: 0.7 + TURN, el: 0.33, look: at(-0.04, 0.33, 0.88) };
/** Which pictures hang where, by the name Blender gave them. */
const PICTURES: Record<string, string> = { ui: 'ui', code: 'code', hand: 'hand', logo: 'logo', 'youtube-tycoon.png': 'youtube' };

interface Head { n: number; t: number; lo: number[]; size: number; pic: { name: string; v: number[][] }[] }

/** Numbers were stored as differences from the one before, because those zip to half the size. */
function unpack(buf: ArrayBuffer) {
  const len = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as Head, { n, t } = head;
  const index = new Uint32Array(buf.slice(4 + len, 4 + len + t * 12)), raw = new Uint16Array(buf.slice(4 + len + t * 12));
  for (let i = 0, was = 0; i < index.length; i++) index[i] = was += (index[i] >>> 1) ^ -(index[i] & 1);
  for (let c = 0; c < 5; c++) for (let i = 1; i < n; i++) raw[c * n + i] += raw[c * n + i - 1];
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), g = (c: number, i: number) => head.lo[c] + (raw[c * n + i] / 65535) * head.size;
  for (let i = 0; i < n; i++) { pos[i * 3] = g(0, i); pos[i * 3 + 1] = g(2, i); pos[i * 3 + 2] = -g(1, i); uv[i * 2] = raw[3 * n + i] / 65535; uv[i * 2 + 1] = raw[4 * n + i] / 65535; }
  return { index, pos, uv, pic: head.pic };
}

const shape = (pos: Float32Array, uv: Float32Array, index: Uint32Array | number[]) => {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(index instanceof Uint32Array ? new BufferAttribute(index, 1) : index); return g;
};

export type Room = Awaited<ReturnType<typeof loadRoom>>;
export async function loadRoom(gl: WebGLRenderer) {
  const trash: { dispose(): void }[] = [];
  // why not three's TextureLoader: it leaves the unpacking of the picture to the moment of first use, which froze a phone for 0.4 s.
  const picture = async (name: string) => { const r = await fetch(`/room/${name}.webp`); if (!r.ok) throw new Error(`${name}.webp: ${r.status}`); const t = new Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none' })); t.flipY = false; t.needsUpdate = true; t.colorSpace = SRGBColorSpace; t.anisotropy = 4; trash.push(t); return t; };
  // why gzip by hand: the host does not squeeze unknown file types, and every browser can unzip by itself.
  const file = fetch('/room/room.bin').then((r) => { if (!r.ok || !r.body) throw new Error(`room.bin: ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
  const [buf, light, ...screens] = await Promise.all([file, picture('room'), ...Object.values(PICTURES).map(picture)]);
  await breathe(); const { index, pos, uv, pic } = unpack(buf), names = Object.keys(PICTURES);

  const uFade = { value: 0 }, uArtBg = { value: 1 }, uRes = { value: new Vector2(1, 1) };
  /** Fading out means turning into the sky behind it. why not see-through: then its own far side would show through the near one. */
  const paint = (map: Texture) => {
    const m = new ShaderMaterial({
      uniforms: { uMap: { value: map }, uFade, uRes, uDeep: U.uDeep, uDawn: U.uDawn, uLonely: U.uLonely, uArtBg, uSunUv: U.uSunUv },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `uniform sampler2D uMap; uniform float uFade, uDeep, uDawn, uLonely, uArtBg; uniform vec2 uRes, uSunUv; varying vec2 vUv; ${SKY}
        void main() { vec3 col = texture2D(uMap, vUv).rgb; if (uFade > 0.0) col = mix(col, sky(gl_FragCoord.xy / uRes), uFade); gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    trash.push(m); return m;
  };
  const group = new Group(); group.scale.setScalar(K); group.rotation.y = TURN;
  const add = (g: BufferGeometry, m: ShaderMaterial, order = 0) => { trash.push(g); const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; group.add(o); return o; };
  add(shape(pos, uv, index), paint(light));
  for (const p of pic) {
    const q = new Float32Array(p.v.flatMap(([x, y, z]) => [x, z, -y])), u = new Float32Array(p.v.flatMap((v) => [v[3], v[4]]));
    add(shape(q, u, [0, 1, 2, 0, 2, 3]), paint(screens[names.indexOf(p.name)]));
  }
  // Where the block floats: out of the big monitor, far enough that its back corner clears the glass.
  const home = at(-0.768, 0.498, 1.6).multiplyScalar(K).applyAxisAngle(new Vector3(0, 1, 0), TURN); group.position.set(0, -1.4, 0).sub(home); group.updateMatrixWorld(true);

  /* The empty view in the editor on the big monitor: the block comes out of its middle. */
  const glass = pic.find((p) => p.name === 'ui')!.v, [g0, g1, , g3] = glass, along = (g: number[], w: number) => (Math.abs(g[3] - g0[3]) > 0.5 ? (0.416 - g0[3]) / (g[3] - g0[3]) : (0.62 - g0[4]) / (g[4] - g0[4])) * w;
  const world = (v: number[]) => group.localToWorld(at(v[0], v[1], v[2])), w0 = world(g0), e1 = world(g1).sub(w0), e3 = world(g3).sub(w0);
  const mid = w0.clone().addScaledVector(e1, along(g1, 1)).addScaledVector(e3, along(g3, 1)), out = e1.clone().cross(e3).normalize(); if (out.z < 0) out.negate();
  const base = group.position.clone(), HOME = new Vector3(0, -1.4, 0), c = new Vector3();

  for (const t of [light, ...screens]) { await breathe(); gl.initTexture(t); }   // to the graphics card one at a time
  const spot = (x: number, y: number, z: number) => group.localToWorld(at(x, y, z));
  return {
    group,
    look: spot(SHOT.look.x, -SHOT.look.z, SHOT.look.y), yaw: SHOT.yaw, el: SHOT.el,
    /** The games on the shelf: where the camera goes for the Games page. */
    shelf: spot(-1.8, -0.45, 1.68),
    /** How the room is framed: height of the view in block units, and how far it is slid aside for the words. */
    frame(asp: number) {
      if (asp >= 1.25) return { H: Math.max(4.94, 8.78 / asp) * K, ox: -0.154, oy: 0 };
      return { H: Math.max(4.6 / asp, 7.4) * K, ox: asp > 0.7 ? -0.06 : -0.126, oy: asp > 0.5 ? -0.055 : -0.02 };   // under the headline, above the buttons
    },
    /** fade: 1 = gone. */
    set(fade: number, artBg: number, w: number, h: number) { uFade.value = fade; uArtBg.value = artBg; uRes.value.set(w, h); group.visible = fade < 1; },
    /**
     * The block pushing out through the glass of the monitor and growing to its full size. e: 0 = still inside, 1 = out.
     * The block itself never moves, because its shaders think in world positions: the room and the camera do the opposite instead, which looks the same.
     */
    emerge(e: number, cam: PerspectiveCamera) {
      const through = smooth(0, 0.42, e), grow = smooth(0.3, 1, e), s = Math.exp(Math.log(0.14) * (1 - grow));
      c.copy(mid).addScaledVector(out, -0.8 + 1.7 * through).lerp(HOME, grow);
      group.position.copy(base).sub(c).divideScalar(s).add(HOME); group.scale.setScalar(K / s); group.updateMatrixWorld(true);
      if (e < 1) cam.position.sub(c).divideScalar(s).add(HOME);
      return s;
    },
    dispose() { trash.forEach((t) => t.dispose()); },
  };
}
