"""step 2: bake. -- pass=light|ao size spp folder"""
import bpy,sys,time,numpy as np
D=sys.argv[-1];A=dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:-1]);S=bpy.context.scene
p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
for d in p.devices:d.use=d.type=='OPTIX'
S.cycles.device='GPU';sz=int(A.get('size',2048));S.cycles.samples=int(A.get('spp',128));S.cycles.use_adaptive_sampling=False
R=next(o for o in bpy.data.objects if o.type=='MESH' and 'BAKE' in o.data.uv_layers)
im=bpy.data.images.new('bake',sz,sz,alpha=True,float_buffer=True);im.generated_color=(0,0,0,0)
for m in R.data.materials:
    t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;t.select=True;m.node_tree.nodes.active=t
bpy.ops.object.select_all(action='DESELECT');R.select_set(True);bpy.context.view_layer.objects.active=R
t=time.time()
if A['pass']=='light':
    S.render.bake.view_from='ACTIVE_CAMERA'   # why: highlights as the opening shot sees them; the orbit is small enough that they stay believable
    bpy.ops.object.bake(type='COMBINED',margin=5,use_clear=True)
else:
    for o in [o for o in bpy.data.objects if o.type=='LIGHT']:bpy.data.objects.remove(o)
    S.world.light_settings.distance=1.2;bpy.ops.object.bake(type='AO',margin=5,use_clear=True);S.view_settings.view_transform='Raw';S.view_settings.exposure=0
a=np.empty(sz*sz*4,np.float32);im.pixels.foreach_get(a);np.save(D+'/../bake/'+A['pass']+'.npy',a.reshape(sz,sz,4))
S.render.image_settings.color_mode='RGB';im.save_render(D+'/../bake/'+A['pass']+'.png',scene=S);print('@@ baked',A['pass'],round(time.time()-t,1))
