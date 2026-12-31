import bpy,bmesh,math,numpy as np
from mathutils import Vector as V,Matrix,Euler
S=bpy.context.scene;MATS={};PAR=[None]
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)+(1,)
def M(name,col='#888888',rough=.5,metal=0,emit=0,noise=0,bump=0,scale=30,coat=0,trans=0,ior=1.45,sss=0,sheen=0):
    if name in MATS:return MATS[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];I=b.inputs
    I['Base Color'].default_value=lin(col);I['Roughness'].default_value=rough;I['Metallic'].default_value=metal
    I['Coat Weight'].default_value=coat;I['Coat Roughness'].default_value=.08;I['Transmission Weight'].default_value=trans;I['IOR'].default_value=ior
    if emit:I['Emission Color'].default_value=lin(col);I['Emission Strength'].default_value=emit
    if sss:I['Subsurface Weight'].default_value=sss;I['Subsurface Radius'].default_value=(.02,.008,.004);I['Subsurface Scale'].default_value=1
    if sheen:I['Sheen Weight'].default_value=sheen
    if noise or bump:
        t=n.new('ShaderNodeTexCoord');x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=scale;x.inputs['Detail'].default_value=6;l.new(t.outputs['Object'],x.inputs['Vector'])
        if noise:
            r=n.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=max(.02,rough-noise);r.inputs['To Max'].default_value=min(1,rough+noise);r.inputs['From Min'].default_value=.3;r.inputs['From Max'].default_value=.7
            l.new(x.outputs['Fac'],r.inputs['Value']);l.new(r.outputs['Result'],I['Roughness'])
        if bump:
            u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.002;l.new(x.outputs['Fac'],u.inputs['Height']);l.new(u.outputs['Normal'],I['Normal'])
    MATS[name]=m;return m
def link(o,mat=None):
    S.collection.objects.link(o)
    if mat:o.data.materials.append(mat)
    if PAR[0]:o.parent=PAR[0]
    return o
def empty(loc=(0,0,0),rot=(0,0,0),s=1,parent=None):
    o=bpy.data.objects.new('g',None);S.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;o.scale=(s,)*3;o.parent=parent;return o
def finish(o,bevel=0,seg=3,sub=0,mirror=False,solid=0,smooth=True,ang=30):
    if mirror:
        d=o.modifiers.new('m','MIRROR');d.use_axis=(False,True,False)
    if solid:
        d=o.modifiers.new('t','SOLIDIFY');d.thickness=solid;d.offset=-1
    if sub:
        d=o.modifiers.new('s','SUBSURF');d.levels=d.render_levels=sub
    if bevel:
        d=o.modifiers.new('b','BEVEL');d.width=bevel;d.segments=seg;d.limit_method='ANGLE';d.angle_limit=math.radians(ang);d.harden_normals=True
    if smooth:
        for p in o.data.polygons:p.use_smooth=True
        if bevel and not sub:
            d=o.modifiers.new('w','WEIGHTED_NORMAL');d.keep_sharp=True
    return o
def mesh(vs,fs,mat,**k):
    me=bpy.data.meshes.new('m');me.from_pydata([tuple(v) for v in vs],[],fs);me.update()
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
    return finish(link(bpy.data.objects.new('o',me),mat),**k)
def extr(p2,y0,y1,mat,plane='xz',inset=0,**k):
    """polygon in a plane, extruded along the third axis from y0 to y1; inset shrinks the y1 face"""
    c=np.mean(np.array(p2),0);n=len(p2)
    f={'xz':lambda a,b,t:(a,t,b),'xy':lambda a,b,t:(a,b,t),'yz':lambda a,b,t:(t,a,b)}[plane]
    q=[tuple(np.array(p)+(c-np.array(p))*inset) for p in p2]
    vs=[f(*p,y0) for p in p2]+[f(*p,y1) for p in q]
    return mesh(vs,[list(range(n)),list(range(n,2*n))]+[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)],mat,**k)
def box(c,s,mat,rot=(0,0,0),bevel=.004,**k):
    o=mesh([(x*s[0]/2,y*s[1]/2,z*s[2]/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)],[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]],mat,bevel=bevel,**k)
    o.location=c;o.rotation_euler=rot;return o
def loft(rings,mat,closed=True,cap=True,**k):
    n=len(rings[0]);vs=[v for r in rings for v in r];fs=[]
    for i in range(len(rings)-1):
        for j in range(n if closed else n-1):
            a=i*n+j;b=i*n+(j+1)%n;fs.append([a,b,b+n,a+n])
    if cap and closed:fs+=[list(range(n)),list(range(len(vs)-n,len(vs)))]
    return mesh(vs,fs,mat,**k)
def cyl(a,b,r,mat,r2=None,n=40,**k):
    a,b=V(a),V(b);d=(b-a);q=d.to_track_quat('Z','Y').to_matrix();r2=r if r2 is None else r2;k.setdefault('bevel',min(r,r2)*.12)
    return loft([[a+q@V((math.cos(t*2*math.pi/n)*r,math.sin(t*2*math.pi/n)*r,0)) for t in range(n)],[b+q@V((math.cos(t*2*math.pi/n)*r2,math.sin(t*2*math.pi/n)*r2,0)) for t in range(n)]],mat,**k)
def tube(pts,r,mat,kind='BEZIER',cyc=False,res=16):
    c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6;c.resolution_u=res;c.use_fill_caps=True
    s=c.splines.new(kind)
    if kind=='BEZIER':
        s.bezier_points.add(len(pts)-1)
        for p,q in zip(s.bezier_points,pts):p.co=q;p.handle_left_type=p.handle_right_type='AUTO'
    else:
        s.points.add(len(pts)-1)
        for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_cyclic_u=cyc;return link(bpy.data.objects.new('t',c),mat)
def lathe(prof,mat,c=(0,0,0),n=96,axis='y',**k):
    """prof = (radius, offset along axis); has uv: u round, v along"""
    f={'y':lambda r,o,t:(math.cos(t)*r+c[0],o+c[1],math.sin(t)*r+c[2]),'z':lambda r,o,t:(math.cos(t)*r+c[0],math.sin(t)*r+c[1],o+c[2]),'x':lambda r,o,t:(o+c[0],math.cos(t)*r+c[1],math.sin(t)*r+c[2])}[axis]
    m=len(prof);vs=[f(r,o,t*2*math.pi/n) for t in range(n) for r,o in prof];fs=[];uv=[]
    for t in range(n):
        for j in range(m-1):
            a=t*m+j;b=((t+1)%n)*m+j;fs.append([a,b,b+1,a+1]);uv.append([(t/n,j/(m-1)),((t+1)/n,j/(m-1)),((t+1)/n,(j+1)/(m-1)),(t/n,(j+1)/(m-1))])
    me=bpy.data.meshes.new('l');me.from_pydata(vs,[],fs);u=me.uv_layers.new(name='UVMap')
    for p,q in zip(me.polygons,uv):
        for li,x in zip(p.loop_indices,q):u.data[li].uv=x
    me.update();return finish(link(bpy.data.objects.new('l',me),mat),**k)
def ell(c,r,mat,rot=(0,0,0),n=48):
    me=bpy.data.meshes.new('e');bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=n//2,radius=1);bm.to_mesh(me);bm.free()
    o=finish(link(bpy.data.objects.new('e',me),mat));o.location=c;o.scale=r if hasattr(r,'__len__') else(r,)*3;o.rotation_euler=rot;return o
def text(s,size,mat,loc,rot,font=None,ext=.0008):
    c=bpy.data.curves.new('x','FONT');c.body=s;c.size=size;c.align_x='CENTER';c.align_y='CENTER';c.extrude=ext
    if font:c.font=bpy.data.fonts.load(font)
    o=link(bpy.data.objects.new('x',c),mat);o.location=loc;o.rotation_euler=rot;return o
def area(loc,target,size,power,col='#ffffff',sy=None):
    d=bpy.data.lights.new('a','AREA');d.energy=power;d.color=lin(col)[:3];d.size=size
    if sy:d.shape='RECTANGLE';d.size_y=sy
    o=bpy.data.objects.new('a',d);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(V(target)-V(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
def camera(target,yaw,el,dist,fov,w,h):
    d=bpy.data.cameras.new('c');d.angle=math.radians(fov);d.clip_end=200;o=bpy.data.objects.new('c',d);S.collection.objects.link(o)
    f=V((math.sin(yaw)*math.cos(el),-math.cos(yaw)*math.cos(el),math.sin(el)));o.location=V(target)+f*dist;o.rotation_euler=(-f).to_track_quat('-Z','Y').to_euler();S.camera=o
    S.render.resolution_x=w;S.render.resolution_y=h;return o
def setup(spp=64,world='#1a1240',ws=.4):
    S.render.engine='CYCLES';p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
    for d in p.devices:d.use=d.type=='OPTIX'
    c=S.cycles;c.device='GPU';c.samples=spp;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.max_bounces=8;c.transparent_max_bounces=16;c.sample_clamp_indirect=6
    S.render.film_transparent=True;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=lin(world);w.node_tree.nodes['Background'].inputs[1].default_value=ws
def clear():
    for o in list(bpy.data.objects):bpy.data.objects.remove(o)
def shot(path):
    S.render.filepath=path;bpy.ops.render.render(write_still=True)
