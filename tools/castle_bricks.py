"""Adds a brick texture to the castle wall in structures.glb.

Run (Blender 4.2+ / 5.x), from the repo root:
  blender -b --factory-startup --python tools/castle_bricks.py

Works on the exported glb, not on UVI_Harbour.blend, so the .blend is never
touched. RE-RUN THIS after every fresh export of structures.glb from Blender,
or the castle goes back to flat red.

why a round trip through Blender instead of patching the glb bytes: the wall
needs new UVs and an embedded image; Blender's importer/exporter does both
and keeps every other node, name and material as it was.
"""
import bpy
import numpy as np
import os
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLB = os.path.join(ROOT, 'public', 'models', 'archipelago', 'structures.glb')
PNG = os.path.join(ROOT, 'tools', 'castle_brick.png')

MATERIAL = 'M_RedBrick'
# One texture tile = 2 bricks wide x 4 rows high, covering this much wall.
# Chunky on purpose: the castle is seen from 90+ units away.
TILE_W, TILE_H = 1.5, 1.3      # metres
PX_W, PX_H = 128, 128
MORTAR = 5                      # pixels

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

# ── 1. Paint the brick tile ────────────────────────────────────────────────
rng = np.random.default_rng(7)
px = np.zeros((PX_H, PX_W, 4), dtype=np.float32)
px[..., 3] = 1.0
mortar = np.array([0.36, 0.10, 0.10])          # sRGB 0-1
base = np.array([0.86, 0.20, 0.19])
rows, cols = 4, 2
bh, bw = PX_H // rows, PX_W // cols
px[..., :3] = mortar
for r in range(rows):
    shift = (bw // 2) if r % 2 else 0          # running bond: every other row offset
    for c in range(cols):
        tone = base * rng.uniform(0.72, 1.12)  # each brick a slightly different red
        y0, y1 = r * bh + MORTAR // 2, (r + 1) * bh - (MORTAR - MORTAR // 2)
        x0, x1 = c * bw + MORTAR // 2, (c + 1) * bw - (MORTAR - MORTAR // 2)
        xs = (np.arange(x0, x1) + shift) % PX_W
        px[y0:y1, xs, :3] = tone
        px[y0:y0 + 3, xs, :3] = np.minimum(tone * 1.18, 1.0)   # lit top edge
        px[y1 - 3:y1, xs, :3] = tone * 0.78                    # shaded bottom edge

img = bpy.data.images.new('castle_brick', PX_W, PX_H, alpha=False)
img.pixels.foreach_set(px.ravel())
img.filepath_raw = PNG
img.file_format = 'PNG'
img.save()

# ── 2. Wire it into the wall material ──────────────────────────────────────
mat = bpy.data.materials[MATERIAL]
nodes, links = mat.node_tree.nodes, mat.node_tree.links
bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
tex = nodes.new('ShaderNodeTexImage')
tex.image = img
links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])   # colour now comes from the texture

# ── 3. Box-project UVs in world space so every brick is the same size ──────
count = 0
for ob in bpy.data.objects:
    if ob.type != 'MESH' or MATERIAL not in [s.material.name for s in ob.material_slots if s.material]:
        continue
    me = ob.data
    uv = me.uv_layers.active or me.uv_layers.new()
    mw = ob.matrix_world
    nm = mw.to_3x3().inverted().transposed()
    for poly in me.polygons:
        n = (nm @ poly.normal).normalized()
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            p = mw @ me.vertices[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:      # top / bottom faces
                u, v = p.x, p.y
            elif ax >= ay:                 # faces looking along X
                u, v = p.y, p.z
            else:                          # faces looking along Y
                u, v = p.x, p.z
            uv.data[li].uv = Vector((u / TILE_W, v / TILE_H))
    count += 1
print('BRICK: textured objects =', count)

# ── 4. Export with the same settings as the stage export ───────────────────
bpy.ops.export_scene.gltf(
    filepath=GLB, export_format='GLB',
    use_active_scene=True, use_selection=False,
    export_apply=True, export_yup=True,
)
print('BRICK: done')
