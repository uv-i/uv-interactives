near=lambda x,z,r=.05:(lambda Ce:np.hypot(Ce[:,0]-x,Ce[:,2]-z)<r)
isl=load('island')[4];allc=np.unique(np.round(isl,3),axis=0)
LH=mk(load('island',near(-.85,-2.2),'foot'));HO=mk(load('island',near(-2.2,-.72),'foot'));JE=mk(load('island',near(-.95,-.82),'foot'))
TR=[mk(load('island',near(a[0],a[2],.01),'foot')) for a in allc if min(math.hypot(a[0]+.85,a[2]+2.2),math.hypot(a[0]+2.2,a[2]+.72),math.hypot(a[0]+.95,a[2]+.82))>.06][:8]
def on(me,x,y,h,s,rz=0,dz=-.03):return put(me,(x,y,h(x,y)+dz),s,(0,0,rz))
G=GAP
on(LH,.78,.3,hU,.6,0,-.05)
for i,(x,y) in enumerate([(.26,.5),(1.3,.55),(.24,.02),(1.22,-.12),(.45,-.3)]):
    if hU(x,y)>H+.1:on(TR[i%len(TR)],x,y,hU,.62)
on(HO,G+3.5,-.22,hV,.62,.15,-.02)
for i,(x,y) in enumerate([(4.3,-.28),(4.05,-.38),(3.18,.35),(4.42,0)]):
    if hV(G+x,y)>H+.08:on(TR[(i+3)%len(TR)],G+x,y,hV,.5)
# submarine, put together as the site does
sub=put(None,(2.5,-.2,1.2),.84,(0,math.radians(-5),math.radians(-24)))
def part(n,loc=(0,0,0),s=1,rot=(0,0,0),par=sub,mat=GOLD):return put(mk(load(n),mat=mat),(loc[0],-loc[2],loc[1]),s,rot,par)
part('sub')
gm=plain('bub','8fb4d8',.25,.6);b=gm.node_tree.nodes['Principled BSDF'].inputs;b['Emission Color'].default_value=(1,.5,.15,1);b['Emission Strength'].default_value=.45;part('glass',mat=gm)
for at,s in(((.16,-.1,.62),.4),((-.8,.13,.42),.52),((.16,-.1,-.62),.4),((-.8,.13,-.42),.52)):part('screw',at,(s*1.3,s,s),(.5,0,0))
for side in(1,-1):
    a=put(None,(.3,-side*.4,-.32),1,(0,.1,0),sub);part('arm',par=a)
    if side==1:
        part('jaw',(.86,-.12,.04),1,(0,-.28,0),a);part('jaw',(.86,-.12,.04),1,(math.pi,.28,0),a)
    else:part('drill',(.86,-.12,.04),1,(0,0,0),a)
def light(kind,loc,e,col,size=.2,rot=None,par=None,**k):
    L=bpy.data.lights.new('l',kind);L.energy=e;L.color=lin(col)
    if kind=='AREA':L.size=size
    else:L.shadow_soft_size=size
    for a,v in k.items():setattr(L,a,v)
    o=bpy.data.objects.new('l',L);S.collection.objects.link(o);o.location=loc;o.parent=par;o.visible_glossy=kind=='AREA'
    if rot:o.rotation_euler=rot
    return o
def aim(o,t):o.rotation_euler=(V(t)-o.location).to_track_quat('-Z','Y').to_euler();return o
light('SPOT',(.68,0,-.35),160,'ffc46b',.04,(0,math.radians(-82),0),sub,spot_size=.9,spot_blend=.8)
# arcade machine
cab=load('cabinet',rec='foot');on(mk(cab,mat=GOLD),G+2.3,-.12,hV,.95,.1,-.1);light('POINT',(G+2.2,-.62,1.35),14,'ff6fa3',.15)
# whale, bent over the gap
P,C,Gl,I,_=load('whale');k=-.85;x=P[:,0].copy();y=P[:,1].copy();r=1/k;P[:,0]=np.sin(x*k)*(r-y);P[:,1]=r-np.cos(x*k)*(r-y)
put(mk((P,C,Gl,I)),(4.42,-.25,H+1.2),1.22,(math.radians(-16),math.radians(-20),math.radians(-10)))
# swimmers
for n,x,y,z,s,rz,ry in(('shark',G+1.15,-.25,3.6,.62,.25,.15),('hammer',3.5,-.1,3.05,.52,2.7,-.1)):put(mk(load(n)),(x,y,z),s,(0,ry,rz))
tb,tf=mk(load('turtle_body')),mk(load('turtle_fin'))
def turtle(x,y,z,s,rot):
    t=put(None,(x,y,z),s,rot);put(tb,(0,0,0),1,(0,0,0),t);put(tf,(.1,-.1,-.005),1,(-.5,0,0),t);put(tf,(.1,.1,-.005),(1,-1,1),(.5,0,0),t)
turtle(3.45,-.5,4.35,1.35,(.55,-.25,-.35));turtle(G+1.95,-.5,2.15,.9,(.5,-.1,2.9))
F=[mk(load(n)) for n in('golden','banner','sweet')];J=[mk(load(n),mat=JEL) for n in('spot','bell')]
used=[]
def ok(p,h,x,y,z,m):return z<H-.25 and z>h(x,y)+m and all(inside(p,x+a,z+b) for a,b in((-m,0),(m,0),(0,-m),(0,m)))
def school(f,p,h,cx,cz,n,s,rx,rz,d=1):
    for _ in range(n*12):
        if n<=0:break
        x=R.gauss(cx,rx);z=R.gauss(cz,rz);y=R.uniform(-.7,.05)
        if ok(p,h,x,y,z,.13) and all((V((x,y,z))-q).length>.17 for q in used):used.append(V((x,y,z)));n-=1;put(F[f],(x,y,z),s*R.uniform(.8,1.15),(0,R.uniform(-.2,.2),R.uniform(-.4,.4)+(0 if d>0 else math.pi)))
school(0,U2,hU,.85,3.9,11,.62,.35,.35);school(1,U2,hU,.9,2.7,9,.55,.35,.35);school(0,V2,hV,G+1.7,2.9,10,.55,.35,.35,-1);school(2,V2,hV,G+3.1,2.6,8,.6,.3,.4,-1);school(1,V2,hV,G+.9,4.5,7,.55,.35,.25);school(2,U2,hU,3.3,2.0,8,.55,.35,.3,-1)
for i,(x,y,z,s) in enumerate([(G+3.35,-.72,4.2,.85),(G+3.95,-.74,4.7,.6),(G+3.0,-.72,3.3,.7),(.5,-.72,1.95,.55),(.42,-.72,4.65,.6)]):put(J[i%2],(x,y,z),s,(.1,.12,i))
# reef
names=['staghorn','table','fan','plates','rods','anemone','brain','cauliflower','sponge'];CO={n:[mk(load(f'coral_{n}_{q}')) for q in(3,8)] for n in names};cu=[]
for p,h,n in((U2,hU,70),(V2,hV,46)):
    x0=min(a for a,_ in p);made=0
    for _ in range(4000):
        if made>=n:break
        x=x0+R.random()*4.6;y=R.uniform(-.74,.7);z=h(x,y)
        if z>H-.6 or not ok(p,h,x,y,z+.14,.12):continue
        if math.hypot(h(x+.07,y)-h(x-.07,y),h(x,y+.07)-h(x,y-.07))/.14>.95:continue
        if p is V2 and abs(x-G-2.3)<.42 and y<.35:continue
        low=p is U2 and .9<x<3.2 and y<.4;s=R.uniform(.35,.5) if low else R.uniform(.5,.85)
        if any(math.hypot(x-a,y-b)<(s+q)*.2 for a,b,q in cu):continue
        cu.append((x,y,s));made+=1;q=R.choice(names[3:] if low else names);put(R.choice(CO[q]),(x,y,z-.01),s,(0,0,R.random()*6.3))
# above the sea
B=mk(load('boat'));put(B,(G+1.05,-.4,wave(G+1.05,-.4)+.03),1.05,(0,-.07,.35))
gb,gw=mk(load('gull_body')),mk(load('gull_wing'))
for x,y,z,s,r in((1.9,-.3,6.5,.55,.3),(2.35,0,6.95,.42,.5),(G+2.35,-.2,6.75,.5,2.8)):
    t=put(None,(x,y,z),s,(.2,0,r));put(gb,(0,0,0),1,(0,0,0),t);put(gw,(0,0,0),1,(.35,0,0),t);put(gw,(0,0,0),(1,-1,1),(-.35,0,0),t)
# spray and bubbles
bpy.ops.mesh.primitive_uv_sphere_add(segments=14,ring_count=9);ball=bpy.context.object;bm_=ball.data;bpy.data.objects.remove(ball);bm_.polygons.foreach_set('use_smooth',[True]*len(bm_.polygons))
sp=bm_.copy();sp.materials.append(plain('foam','f4fbff',.3,0,.25));bu=bm_.copy();bu.materials.append(plain('bub2','bfeaff',.05,1,.25))
for cx,n,pw in((3.4,90,1.05),):
    for _ in range(n):
        a=R.random()*6.28;q=R.random()**.6*.42*pw;put(sp,(cx+math.cos(a)*q,-.2+math.sin(a)*q*.8,H+.03+R.random()**2*.75*pw*(1.1-q)),R.uniform(.01,.034))
for cx,cz,n in((1.15,1.5,16),(.6,3.4,10),(G+2.75,1.6,14),(G+1.2,2.6,8),(G+3.4,3.0,9),(3.6,3.8,8)):
    for i in range(n):
        x=cx+R.gauss(0,.09);z=cz+i*.07
        if z<H-.1:put(bu,(x,R.uniform(-.75,-.5),z),R.uniform(.012,.034))
# lighthouse light
light('POINT',(.72,.0,H+.36+1.45),40,'ffd98a',.1)
# the name
cu_=bpy.data.curves.new('t','FONT');cu_.font=bpy.data.fonts.load(D+'/baloo.ttf');cu_.body='INTERACTIVES';cu_.size=1.5;cu_.extrude=.2;cu_.bevel_depth=.055;cu_.bevel_resolution=5;cu_.align_x='CENTER';cu_.space_character=1.09;cu_.resolution_u=10
t=put(cu_,(0,0,0));bpy.context.view_layer.update();t.rotation_euler=(math.pi/2,0,0);MID=(GAP+4.6)/2;k=9.35/t.dimensions.x;t.scale=(k,)*3;FL=-1.75;t.location=(MID,-1.15,FL+.06);cu_.materials.append(plain('name','ffe7b4',.36,.4,.1))
print('@@ text h',t.dimensions[:])
# studio: one sweep of violet
pr=[(-14,FL),(3.5,FL)]+[(3.5+5*math.sin(a),FL+5-5*math.cos(a)) for a in np.linspace(0,math.pi/2,24)[1:]]+[(8.5,26)]
me=bpy.data.meshes.new('bg');me.from_pydata([(x,y,z) for y,z in pr for x in(-40,50)],[],[[2*i,2*i+1,2*i+3,2*i+2] for i in range(len(pr)-1)]);bg=plain('bg','5238c4',.75);nt=bg.node_tree;g_,s_=pos(nt);v_=nt.nodes.new('ShaderNodeVectorMath');v_.operation='DISTANCE';nt.links.new(g_.outputs[0],v_.inputs[0]);v_.inputs[1].default_value=(MID-1,8.5,5.5)
gl=rng(nt,v_.outputs[1],15,0,0,1);b_=nt.nodes['Principled BSDF'].inputs;b_['Emission Color'].default_value=(*lin('7a5cff'),1);nt.links.new(mth(nt,'MULTIPLY',mth(nt,'POWER',gl,1.7),.5),b_['Emission Strength']);me.materials.append(bg);me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));put(me,(0,0,0))
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(*lin('7a68e0'),1);W.node_tree.nodes['Background'].inputs[1].default_value=.32
aim(light('AREA',(-3,-9,12),1900,'fff0e0',4),(MID,0,2));aim(light('AREA',(16,-5,7),420,'a890ff',5),(MID,0,2));aim(light('AREA',(MID,6,12),520,'ff9ad0',5),(MID,0,4));aim(light('AREA',(MID,-11,1.2),620,'ffe2b8',4),(MID,0,-1.6)).visible_glossy=False;aim(light('AREA',(MID,0,-.25),60,'4fd0ff',5),(MID,0,-3))
# the beam
def beam(a,b,r0,r1,e):
    n=40;a,b=V(a),V(b);q=(b-a).to_track_quat('Z','Y').to_matrix();vs=[c+q@V((math.cos(t*6.2832/n)*r,math.sin(t*6.2832/n)*r,0)) for c,r in((a,r0),(b,r1)) for t in range(n)]
    me=bpy.data.meshes.new('beam');me.from_pydata([tuple(v) for v in vs],[],[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)]);at=me.attributes.new('K','FLOAT','POINT');at.data.foreach_set('value',[1]*n+[0]*n)
    m=bpy.data.materials.new('beam');m.use_nodes=True;nt=m.node_tree;ns=nt.nodes;l=nt.links;k_=ns.new('ShaderNodeAttribute');k_.attribute_name='K';lw=ns.new('ShaderNodeLayerWeight');lw.inputs[0].default_value=.5
    f=mth(nt,'MULTIPLY',mth(nt,'POWER',k_.outputs[2],1.6),mth(nt,'POWER',mth(nt,'SUBTRACT',1,lw.outputs[1]),2.4));em=ns.new('ShaderNodeEmission');em.inputs[0].default_value=(1,.8,.45,1);l.new(mth(nt,'MULTIPLY',f,e),em.inputs[1]);ad=ns.new('ShaderNodeAddShader');l.new(em.outputs[0],ad.inputs[0]);l.new(ns.new('ShaderNodeBsdfTransparent').outputs[0],ad.inputs[1]);l.new(ad.outputs[0],ns['Material Output'].inputs[0])
    me.materials.append(m);me.polygons.foreach_set('use_smooth',[True]*n);o=put(me,(0,0,0));o.visible_shadow=o.visible_glossy=o.visible_diffuse=False
LP=V((.78-.045*1.45,.3-.0,hU(.78,.3)+2.24*.6));beam(LP,LP+V((-7.5,-.6,.9)),.08,1.15,.34)
cam=bpy.data.cameras.new('c');cam.lens=70;co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
tgt=V((MID,-.2,float(A.get('tz',2.5))));az=math.radians(float(A.get('az',-9)));el=math.radians(float(A.get('el',9)));d=float(A.get('dist',39));co.location=tgt+V((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*d;aim(co,tgt)
S.render.engine='CYCLES';p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
for v in p.devices:v.use=v.type=='OPTIX'
cy=S.cycles;cy.device='GPU';cy.samples=int(A.get('spp',48));cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.transparent_max_bounces=16;cy.max_bounces=8;cy.sample_clamp_indirect=6
pc=float(A.get('pc',45));S.render.resolution_x=2560;S.render.resolution_y=1440;S.render.resolution_percentage=int(pc);S.view_settings.view_transform='Standard';S.view_settings.look='None';S.view_settings.exposure=float(A.get('ex',0))
if 'crop' in A:
    q=[float(v) for v in A['crop'].split(',')];S.render.use_border=S.render.use_crop_to_border=True;S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=q
S.render.filepath=A['o'];print('@@ dressed',round(time.time()-T0,1));bpy.ops.render.render(write_still=True);print('@@ done',round(time.time()-T0,1))
