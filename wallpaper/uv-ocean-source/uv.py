import bpy,bmesh,math,sys,time,random,numpy as np
from mathutils import Vector as V,Matrix,Euler,noise
A=dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:]);D=A['d'];T0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;R=random.Random(7)
H=5.2;FR=-.85;BK=.85;GAP=4.75
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)
# ---------- materials
def ramp(nt,stops,src):
    r=nt.nodes.new('ShaderNodeValToRGB');e=r.color_ramp.elements
    while len(e)<len(stops):e.new(.5)
    for el,(p,c) in zip(e,stops):el.position=p;el.color=lin(c)+(1,)
    nt.links.new(src,r.inputs[0]);return r.outputs[0]
def pos(nt):
    g=nt.nodes.new('ShaderNodeNewGeometry');s=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(g.outputs['Position'],s.inputs[0]);return g,s
def rng(nt,src,a,b,c=0,d=1):
    m=nt.nodes.new('ShaderNodeMapRange');m.inputs[1].default_value=a;m.inputs[2].default_value=b;m.inputs[3].default_value=c;m.inputs[4].default_value=d;nt.links.new(src,m.inputs[0]);return m.outputs[0]
def mth(nt,op,a,b):
    m=nt.nodes.new('ShaderNodeMath');m.operation=op
    for i,x in enumerate((a,b)):
        if isinstance(x,(int,float)):m.inputs[i].default_value=x
        else:nt.links.new(x,m.inputs[i])
    return m.outputs[0]
WATER=[(0,'2a2f8f'),(.3,'2c55bd'),(.7,'2f95dc'),(1,'63e0e6')]
def water(nt,s):return ramp(nt,WATER,rng(nt,s.outputs[2],.2,H))
def clay(name,rough=.42,coat=.15,haze=.62,caustic=False,wet=True,glow=3.0):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;n=nt.nodes;l=nt.links;b=n['Principled BSDF'];out=n['Material Output']
    a=n.new('ShaderNodeAttribute');a.attribute_name='Col';g=n.new('ShaderNodeAttribute');g.attribute_name='Glow'
    l.new(a.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough;b.inputs['Coat Weight'].default_value=coat
    l.new(a.outputs[0],b.inputs['Emission Color']);l.new(mth(nt,'MULTIPLY',g.outputs[2],glow),b.inputs['Emission Strength'])
    if not wet:return m
    geo,s=pos(nt);w=water(nt,s);under=rng(nt,s.outputs[2],H-.02,H-.12);f=mth(nt,'MULTIPLY',under,rng(nt,s.outputs[1],FR,BK,.06,haze))
    f=mth(nt,'MULTIPLY',f,mth(nt,'SUBTRACT',1,g.outputs[2]))
    sh=b.outputs[0]
    if caustic:
        nz=n.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=1.6;l.new(geo.outputs['Position'],nz.inputs[0])
        v=n.new('ShaderNodeVectorMath');v.operation='ADD';l.new(geo.outputs['Position'],v.inputs[0]);l.new(nz.outputs[1],v.inputs[1])
        vo=n.new('ShaderNodeTexVoronoi');vo.feature='DISTANCE_TO_EDGE';vo.inputs['Scale'].default_value=3.2;l.new(v.outputs[0],vo.inputs[0])
        ns=n.new('ShaderNodeSeparateXYZ');l.new(geo.outputs['Normal'],ns.inputs[0])
        c=mth(nt,'MULTIPLY',mth(nt,'MULTIPLY',rng(nt,vo.outputs[0],.11,0),rng(nt,ns.outputs[2],.35,.9)),mth(nt,'MULTIPLY',under,.55))
        e=n.new('ShaderNodeEmission');e.inputs[0].default_value=(.45,.85,1,1);l.new(c,e.inputs[1]);ad=n.new('ShaderNodeAddShader');l.new(sh,ad.inputs[0]);l.new(e.outputs[0],ad.inputs[1]);sh=ad.outputs[0]
    e=n.new('ShaderNodeEmission');l.new(w,e.inputs[0]);e.inputs[1].default_value=.75;x=n.new('ShaderNodeMixShader');l.new(f,x.inputs[0]);l.new(sh,x.inputs[1]);l.new(e.outputs[0],x.inputs[2]);l.new(x.outputs[0],out.inputs[0]);return m
CLAY=clay('clay');GOLD=clay('gold',.3,.5,.0);ROCK=clay('rock',.75,0,.6,True);JEL=clay('jel',.3,.3,.3,glow=.75)
def plain(name,col,rough=.4,coat=0,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'].inputs;b['Base Color'].default_value=lin(col)+(1,);b['Roughness'].default_value=rough;b['Coat Weight'].default_value=coat;b['Coat Roughness'].default_value=.1
    if emit:b['Emission Color'].default_value=lin(col)+(1,);b['Emission Strength'].default_value=emit
    return m
def shellmat():
    m=bpy.data.materials.new('shell');m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];_,s=pos(nt);w=water(nt,s);nt.links.new(w,b.inputs['Base Color']);nt.links.new(w,b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.42;b.inputs['Roughness'].default_value=.12;return m
def pane():
    m=bpy.data.materials.new('pane');m.use_nodes=True;nt=m.node_tree;n=nt.nodes;l=nt.links;_,s=pos(nt);w=water(nt,s)
    t=n.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=(.86,.95,1,1);e=n.new('ShaderNodeEmission');l.new(w,e.inputs[0]);e.inputs[1].default_value=.9
    a=n.new('ShaderNodeMixShader');a.inputs[0].default_value=.1;l.new(t.outputs[0],a.inputs[1]);l.new(e.outputs[0],a.inputs[2])
    g=n.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.05;f=n.new('ShaderNodeFresnel');f.inputs[0].default_value=1.33
    x=n.new('ShaderNodeMixShader');l.new(f.outputs[0],x.inputs[0]);l.new(a.outputs[0],x.inputs[1]);l.new(g.outputs[0],x.inputs[2]);l.new(x.outputs[0],n['Material Output'].inputs[0]);return m
def surf():
    m=bpy.data.materials.new('surf');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'].inputs;b['Base Color'].default_value=lin('3fc4dc')+(1,);b['Roughness'].default_value=.1;b['Alpha'].default_value=.82;b['Emission Color'].default_value=lin('3fc4dc')+(1,);b['Emission Strength'].default_value=.18;return m
# ---------- models from the site
def load(name,pick=None,rec=None):
    b=open(f'{D}/m/{name}.bin','rb').read();n,ni=np.frombuffer(b,np.uint32,2);o=8;out=[]
    for k in(3,3,1,3):out.append(np.frombuffer(b,np.float32,n*k,o).reshape(-1,k).copy());o+=n*k*4
    P,C,G,Ce=out;I=np.frombuffer(b,np.uint32,ni,o).reshape(-1,3).copy()
    if pick is not None:I=I[pick(Ce)[I[:,0]]]
    if rec=='foot':u=np.unique(I);q=P[u];P=P-np.array([(q[:,0].min()+q[:,0].max())/2,q[:,1].min(),(q[:,2].min()+q[:,2].max())/2],np.float32)
    elif rec is not None:P=P-np.array(rec,np.float32)
    return P,C,G,I,Ce
def mk(d,smooth=True,mat=None):
    P,C,G,I=d[:4];u,inv=np.unique(I,return_inverse=True);P,C,G=P[u],C[u],G[u];I=inv.reshape(-1,3)
    me=bpy.data.meshes.new('m');me.from_pydata(np.stack([P[:,0],-P[:,2],P[:,1]],1).tolist(),[],I.tolist())
    a=me.attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([C,np.ones((len(C),1),np.float32)],1).ravel())
    a=me.attributes.new('Glow','FLOAT','POINT');a.data.foreach_set('value',G.ravel())
    me.materials.append(mat or CLAY)
    if smooth:
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.set_sharp_from_angle(angle=math.radians(38))
    me.update();return me
def put(me,loc,s=1,rot=(0,0,0),par=None):
    o=bpy.data.objects.new('o',me);S.collection.objects.link(o);o.location=loc;o.scale=(s,)*3 if isinstance(s,(int,float)) else s;o.rotation_euler=rot;o.parent=par;return o
# ---------- letters
def fillet(p,r,n=10):
    o=[]
    for i,(q,rr) in enumerate(zip(p,r)):
        q=V(q);a=(V(p[i-1])-q);b=(V(p[(i+1)%len(p)])-q)
        if rr==0:o.append(q);continue
        an=a.angle(b)/2;t=rr/math.tan(an);c=q+(a.normalized()+b.normalized()).normalized()*(rr/math.sin(an));s=q+a.normalized()*t-c;e=q+b.normalized()*t-c;w=s.angle_signed(e)
        for k in range(n+1):
            z=-w*k/n;o.append(c+V((s.x*math.cos(z)-s.y*math.sin(z),s.x*math.sin(z)+s.y*math.cos(z))))
    return [tuple(q) for q in o]
TOP=8
U2=fillet([(0,TOP),(0,0),(4.3,0),(4.3,TOP),(2.72,TOP),(2.72,1.95),(1.58,1.95),(1.58,TOP)],[0,2.0,2.0,0,0,.56,.56,0],20)
V2=fillet([(0,TOP),(0,H),(1.42,0),(3.18,0),(4.6,H),(4.6,TOP),(2.98,TOP),(2.98,H),(2.3,2.35),(1.62,H),(1.62,TOP),],[0,0,.5,.5,0,0,0,0,.16,0,0],12)
V2=[(x+GAP,z) for x,z in V2]
def inside(p,x,z):
    c=False;n=len(p)
    for i in range(n):
        (a,b),(e,f)=p[i],p[i-1]
        if (b>z)!=(f>z) and x<(e-a)*(z-b)/(f-b)+a:c=not c
    return c
def prism(p,y0,y1):
    me=bpy.data.meshes.new('p');n=len(p);me.from_pydata([(x,y0,z) for x,z in p]+[(x,y1,z) for x,z in p],[],[list(range(n)),list(range(n,2*n))[::-1]]+[[i,n+i,n+(i+1)%n,(i+1)%n] for i in range(n)]);return fix(me)
def fix(me):
    b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free();return me
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
fb=lambda x,y,s=1:noise.fractal(V((x*s,y*s,3.1)),1,2,3)
def hU(x,y):
    h=.42+.16*fb(x,y,1.3)+.35*sm(.1,.8,y)+.55*sm(1.3,2.1,abs(x-2.15))
    c=sm(1.75,.7,x+.25*fb(x,y,1.7))*sm(-.35,.25,y+.2*fb(x+5,y,1.5));h+=c*1.5+2.4*sm(1.62,1.05,x+.2*fb(x,y+4,2))*sm(-.2,.35,y+.18*fb(x+9,y,2))*c
    h+=.9*sm(.15,.7,y+.1*fb(x,y,2))*sm(2.9,3.6,x)
    i=sm(1.56,1.25,x+.1*fb(x,y,2))*sm(-.62,-.3,y+.12*fb(x+3,y,2));return h*(1-i)+i*(H+.3+.1*fb(x,y,2)+.1*sm(0,.6,y)) if i>0 else h
def hV(x,y):
    x-=GAP;h=.5+.14*fb(x,y,1.3)+.3*sm(.2,.8,y)+1.1*sm(.25,.7,y+.12*fb(x,y,2))*sm(1.9,1.0,x)
    c=sm(2.55,3.2,x+.2*fb(x,y,1.7))*sm(-.3,.3,y+.2*fb(x,y,1.5));h+=c*(4.55);i=sm(2.95,3.2,x+.08*fb(x,y,2))*sm(-.66,-.36,y+.1*fb(x,y,2));h=h*(1-i)+i*(H+.24+.07*fb(x,y,2.3))
    pk=max(0,1-math.hypot((x-4.0)/.78,(y-.45)/.6));h+=c*(1.9*pk**.9+.25*fb(x,y,3.1)*pk)
    return h
wave=lambda x,y:H+.055*math.sin(2.1*x+1.3*y)+.035*math.sin(4.3*x-2.2*y+1)
def solid(f,x0,x1,st,base):
    nx=int((x1-x0)/st)+1;ys=np.arange(FR-.1,BK+.1+st,st);ny=len(ys);vs=[];k=random.Random(3)
    for i in range(nx):
        for j,y in enumerate(ys):
            x=x0+i*st+(k.random()-.5)*st*.5*(0<i<nx-1);y+=(k.random()-.5)*st*.5*(0<j<ny-1);vs.append((x,y,f(x,y)))
    n=len(vs);vs+=[(x,y,base) for x,y,_ in vs];fs=[]
    for i in range(nx-1):
        for j in range(ny-1):
            a,b,c,d=i*ny+j,(i+1)*ny+j,(i+1)*ny+j+1,i*ny+j+1;fs+=[[a,b,c],[a,c,d]] if (i+j)%2 else [[a,b,d],[b,c,d]];fs.append([a+n,d+n,c+n,b+n])
    for i in range(nx-1):
        for a,b in((i*ny,(i+1)*ny),(i*ny+ny-1,(i+1)*ny+ny-1)):fs.append([a,b,b+n,a+n])
    for j in range(ny-1):
        for a in(j,(nx-1)*ny+j):fs.append([a,a+1,a+1+n,a+n])
    me=bpy.data.meshes.new('t');me.from_pydata(vs,[],fs);return fix(me)
def boo(a,b,op):
    o=bpy.data.objects.new('a',a);q=bpy.data.objects.new('b',b);S.collection.objects.link(o);S.collection.objects.link(q);m=o.modifiers.new('b','BOOLEAN');m.operation=op;m.object=q;m.solver='EXACT'
    bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o);bpy.data.objects.remove(q);return me
SH,PA,SU=shellmat(),pane(),surf();c=lambda h:np.array(lin(h))
def paint(me):
    me.materials.clear();me.materials.append(ROCK);co=me.attributes.new('Col','FLOAT_COLOR','CORNER');me.attributes.new('Glow','FLOAT','POINT')
    for p in me.polygons:
        q=p.center;n=p.normal;cut=abs(q.y-FR)<.01 or abs(q.y-BK)<.01 or n.z<-.3
        if q.z>H+1.0 and n.z>.1:k=c('fbf3ff')
        elif q.z>H+.17 and n.z>.72 and q.z<H+.62:k=c('45c08e')
        elif q.z>H-.5 and n.z>.6 and q.z<H+.2:k=c('ffdcc0')
        elif n.z>.72:k=c('efc6ee')*(.55+.45*min(1,q.z/3))+c('6676d2')*.12
        else:k=c('7461c4')*(.8+.35*noise.noise(q*2.3))
        if cut:
            b=math.floor((q.z+.12*math.sin(q.x*2.2)+.05*math.sin(q.x*6))*4.2)%3;k=c(('5a44ad','4a3596','6a50c4')[b])
        for i in p.loop_indices:co.data[i].color=(*k,1)
def strata(me):   # cut faces need points to carry the bands
    b=bmesh.new();b.from_mesh(me);f=[x for x in b.faces if len(x.verts)>4 or x.calc_area()>.02];bmesh.ops.triangulate(b,faces=f)
    for _ in range(5):
        e=[x for x in b.edges if x.calc_length()>.17];
        if not e:break
        bmesh.ops.subdivide_edges(b,edges=e,cuts=1);bmesh.ops.triangulate(b,faces=[x for x in b.faces if len(x.verts)>3])
    for v in b.verts:   # broken rock, never a clean saw cut
        if v.co.z<H-.1:
            k=.07*sm(1.6,.3,v.co.z);v.co+=V((noise.noise(v.co*3),noise.noise(v.co*3+V((9,0,0))),noise.noise(v.co*3+V((0,9,0)))*.8))*k*1.6
    b.to_mesh(me);b.free();return me
def wall(p,f):   # only the letter's own walls: a shell face inside the rock shows through its cracks
    q=f.calc_center_median()
    if q.y>BK-.05:return True
    for i in range(len(p)):
        a=V(p[i-1]);b=V(p[i])-a;w=V((q.x,q.z))-a;t=min(1,max(0,w.dot(b)/max(b.dot(b),1e-9)))
        if (w-b*t).length<.02:return True
    return False
for p,h in((U2,hU),(V2,hV)):
    x0=min(a for a,_ in p)-.1;x1=max(a for a,_ in p)+.1
    rock=strata(boo(prism(p,FR,BK),solid(h,x0,x1,.13,-1),'INTERSECT'));paint(rock);put(rock,(0,0,0))
    w=boo(prism(p,FR+.012,BK-.012),solid(wave,x0,x1,.1,-1),'INTERSECT');w=boo(w,solid(lambda x,y:h(x,y)-.03,x0,x1,.13,-2),'DIFFERENCE')
    for nm,mt,test in(('shell',SH,lambda f:wall(p,f) and not(f.normal.y<-.9 or (f.normal.z>.8 and f.calc_center_median().z>H-.3))),('pane',PA,lambda f:f.normal.y<-.9 and f.calc_center_median().y<FR+.05),('surf',SU,lambda f:f.normal.z>.8 and f.calc_center_median().z>H-.3)):
        b=bmesh.new();b.from_mesh(w);bmesh.ops.delete(b,geom=[f for f in b.faces if not test(f)],context='FACES');m2=bpy.data.meshes.new(nm);b.to_mesh(m2);b.free();m2.materials.clear();m2.materials.append(mt)
        for q in m2.polygons:q.material_index=0;q.use_smooth=nm=='surf'
        o=put(m2,(0,0,0));o.visible_shadow=False
        if nm=='shell':o.visible_diffuse=True
print('@@ letters',round(time.time()-T0,1))
exec(open(D+'/dress.py').read())
