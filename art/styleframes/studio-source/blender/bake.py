"""Live room, step 1: build room.py's scene, throw away what the limited orbit can never show, bake the light into one picture.
   blender -b --factory-startup --python bake.py -- size=2048 spp=256 <this folder>"""
import sys,os,time;D=sys.argv[-1];sys.path.insert(0,D);T0=time.time()
def say(*a):print('@@',round(time.time()-T0,1),*a,flush=True)
src=open(D+'/room.py',encoding='utf8').read();src=src[:src.index("if 'ao' in A:")]
import man,lib
from lib import *
exec(compile(src,'room.py','exec'))
say('built');bpy.data.objects.remove(q)
bpy.context.view_layer.update()
# ---------------------------------------------------------------- every object to a plain mesh in world space
PIC={'ui','code','hand','youtube-tycoon.png','logo'}
HEAD={'skin','fur','locks','eyew','eyeb','eyek'};FINE={'skin2','sweat','rib','denim','gold','frame','shade','shell','eleph','elephpale','eye','glint','blush','tusk','cream','bez','vio','hel','visor','leather','accent','lap','keys','keyglow','shoe','sole','yolk','crackedge','note','shade2','bulb','mug'}
ROUGH={'wall','cut','slab','felt','dark'}
for o in bpy.data.objects:   # rounded corners cost four times what they show from out here
    for d in o.modifiers:
        if d.type=='BEVEL':
            m=o.data.materials[0].name if o.data.materials else '';d.segments=1 if m in('fl0','fl1','fl2','slat','keys','keyglow','wall','cut','slab','dark') else min(d.segments,2)
        if d.type=='SUBSURF' and o.data.materials[0].name!='hel':d.levels=d.render_levels=min(1,d.levels)
    if o.type=='CURVE':o.data.bevel_resolution=1;o.data.resolution_u=min(o.data.resolution_u,5)
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();out=[];tot={}
for o in list(bpy.data.objects):
    if o.type not in('MESH','CURVE') :continue
    ev=o.evaluated_get(dg);me=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg);n=bpy.data.objects.new('n',me);S.collection.objects.link(n);me.transform(o.matrix_world)
    if o.matrix_world.determinant()<0:me.flip_normals()
    out.append(n);o['old']=1
for o in list(bpy.data.objects):
    if o.get('old'):bpy.data.objects.remove(o)
bpy.context.view_layer.update()
def tris(me):return sum(len(p.vertices)-2 for p in me.polygons)
for o in out:
    nm=o.data.materials[0].name;t=tris(o.data);size=max(o.dimensions)
    # dense skins (voxel remesh) and spheres come down to what their size on screen deserves
    want=max(120,int({'sweat':5200,'denim':3400,'skin':5200,'eleph':3000,'hel':3200,'visor':700,'shell':1500}.get(nm,0) or 4200*size**.9))
    if nm not in ROUGH|PIC|{'locks'} and t>want*1.3:
        d=o.modifiers.new('d','DECIMATE');d.ratio=want/t;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier='d')
    if nm not in PIC|{'visor','fur'}:   # fur is an open sheet: 'outside' cannot be worked out from its shape
        bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
    tot[nm]=tot.get(nm,0)+tris(o.data)
say('tris',sum(tot.values()),sorted(tot.items(),key=lambda x:-x[1])[:16])
# ---------------------------------------------------------------- what the orbit can see
from mathutils.bvhtree import BVHTree
pics=[o for o in out if o.data.materials[0].name in PIC];solid=[o for o in out if o not in pics]
bpy.ops.object.select_all(action='DESELECT')
for o in solid:
    w=4.2 if o.data.materials[0].name in HEAD else 2.0 if o.data.materials[0].name in FINE else .55 if o.data.materials[0].name in ROUGH else 1.0
    a=o.data.attributes.new('w','FLOAT','FACE');a.data.foreach_set('value',[w]*len(o.data.polygons))
    if 'UVMap' not in o.data.uv_layers:o.data.uv_layers.new(name='UVMap')
    o.data.uv_layers[0].name='UVMap';o.select_set(True)
R=solid[0];bpy.context.view_layer.objects.active=R;bpy.ops.object.join()
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.quads_convert_to_tris();bpy.ops.object.mode_set(mode='OBJECT')
bm=bmesh.new();bm.from_mesh(R.data);bm.faces.ensure_lookup_table();tree=BVHTree.FromBMesh(bm)
views=[V((math.sin(y)*math.cos(e),-math.cos(y)*math.cos(e),math.sin(e))) for y in(.70-.62,.70-.3,.70,.70+.3,.70+.62) for e in(.33-.2,.33,.33+.3)]
hide=[]
for f in bm.faces:
    c0=f.calc_center_median();A3=f.calc_area();P=[c0]+[c0.lerp(v.co,.8) for v in f.verts];ok=False
    if A3>.004:   # a big triangle can be seen through one corner: look at many spots of it
        a,b,c=[v.co for v in f.verts];n=min(24,3+int(A3**.5*22));P+=[a+(b-a)*(i/n)+(c-a)*(j/n) for i in range(1,n) for j in range(1,n-i)]
    for d in views:
        if f.normal.dot(d)<.01:continue
        if any(tree.ray_cast(p+f.normal*.0006+d*.0004,d)[0] is None for p in P):ok=True;break
    if not ok:hide.append(f.index)
say('faces',len(bm.faces),'hidden',len(hide))
bm.free();S.tool_settings.mesh_select_mode=(False,False,True)   # why: in vertex mode a face counts as selected as soon as its corners are, which took a wall with it
me=R.data;sel=np.zeros(len(me.polygons),bool);sel[hide]=True
for e in me.edges:e.select=False
for v in me.vertices:v.select=False
me.polygons.foreach_set('select',sel)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_mode(type='FACE');bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
rest=[o for o in bpy.context.selected_objects if o is not R]
bpy.ops.object.select_all(action='DESELECT');R.select_set(True);bpy.context.view_layer.objects.active=R
# ---------------------------------------------------------------- unwrap: skins and props twice as sharp as the floor, bare walls half
me=R.data;uv=me.uv_layers.new(name='BAKE');me.uv_layers.active=uv
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=0);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.object.mode_set(mode='OBJECT')
uv=me.uv_layers['BAKE'];n=len(me.loops);a=np.empty(n*2,np.float32);uv.data.foreach_get('uv',a);a=a.reshape(-1,2);w=np.empty(len(me.polygons),np.float32);me.attributes['w'].data.foreach_get('value',w);a*=np.repeat(w,3)[:,None];uv.data.foreach_set('uv',a.ravel())
say('unwrapped');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=.0009,shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
a=np.empty(n*2,np.float32);me.uv_layers['BAKE'].data.foreach_get('uv',a);a=a.reshape(-1,3,2);fill=float(np.abs(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0])).sum()/2);say('packed, fill',round(fill,3),'tris',len(me.polygons))
me.uv_layers.active=me.uv_layers['BAKE'];me.uv_layers['UVMap'].active_render=True
# the helmet's picture must keep reading its own uv, not the baking one
for m in me.materials:
    for t in [t for t in m.node_tree.nodes if t.type=='TEX_IMAGE']:
        u=m.node_tree.nodes.new('ShaderNodeUVMap');u.uv_map='UVMap';m.node_tree.links.new(u.outputs[0],t.inputs['Vector'])
import pickle
vs=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',vs);li=np.empty(n,np.int32);me.loops.foreach_get('vertex_index',li)
pic=[]
for o in pics:
    m=o.data;u=m.uv_layers[0].data;pic.append((m.materials[0].name,[tuple(m.vertices[l.vertex_index].co)+tuple(u[l.index].uv) for l in m.loops]))
pickle.dump(dict(v=vs.reshape(-1,3),i=li.reshape(-1,3),uv=a.reshape(-1,2),pic=pic),open(D+'/../bake/geo.pkl','wb'))
for x in rest:x.hide_select=True
bpy.ops.wm.save_as_mainfile(filepath=D+'/../bake/room.blend',compress=False);say('saved')
