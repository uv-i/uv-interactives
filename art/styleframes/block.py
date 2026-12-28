# Style-frame scene: a cut-out block of ocean with a submarine. Built from scratch, no old assets.
# blender -b --factory-startup --python block.py -- <palette|all> <out_dir> [percent] [samples] [m = portrait phone]
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix, noise
argv = sys.argv[sys.argv.index('--')+1:]
WHICH, OUT = argv[0], argv[1]
PCT = int(argv[2]) if len(argv) > 2 else 100
SPP = int(argv[3]) if len(argv) > 3 else 160
PHONE = len(argv) > 4 and argv[4] == 'm'
W, BOT = 3.0, -6.2

# water: shallow / mid / deep. sun: colour, strength. night dims the sky and lifts the lamps.
P = {
 'lagoon': dict(bg='F3CFA6', shallow='5FE3DC', mid='1C9DB8', deep='0B3A6B', rock='6E7F9E', sand='FFE2AE', cut='C98F6B', cut2='E8B98C',
   grass='7CC66A', roof='F2644B', wall='FFF4E2', sub='FFB627', sub2='FFF4E2', coral=['FF6F61','FF9E7A','F7C548','E85D9A'], kelp='2FA37C',
   lamp='FFD27A', sun=('FFE9C8',3.6), amb=.75, lampk=1.0),
 'abyss': dict(face='4FA8E8', bg='1B2B5E', shallow='2F8FD0', mid='12458F', deep='060D2C', rock='3A4A7C', sand='7E8FC2', cut='27315C', cut2='34417A',
   grass='2F7F86', roof='F28A3C', wall='C9D4F2', sub='FF8A3D', sub2='FFE7C4', coral=['25E0C8','FF5FA8','7C7BFF','FFC24D'], kelp='1FA39A',
   lamp='FFC15E', sun=('9DB8FF',1.7), amb=.35, lampk=2.4),
 'clay': dict(bg='DDB9BE', shallow='8CC4F7', mid='4C7BDD', deep='2B2B78', rock='8C7FB0', sand='F7DCCB', cut='B5737A', cut2='D99A92',
   grass='F07A54', roof='5B93EA', wall='FBEDE3', sub='F2603F', sub2='FBEDE3', coral=['F2603F','FF9A76','FFD0A8','6FA5F5'], kelp='D9566B',
   lamp='FFB066', sun=('FFE3D2',3.3), amb=.7, lampk=1.2),
 'violet': dict(face='BFE9FF', bg='6A55C8', shallow='56D6D9', mid='3A6FD0', deep='2A1466', rock='7461C4', sand='E9C9F0', cut='4A3596', cut2='6A50C4',
   grass='45C08E', roof='F5A03A', wall='F3E6FF', sub='FFC23C', sub2='FFF3DA', coral=['FF6FA3','FFA24C','B388FF','4FE0C0'], kelp='2FB39A',
   lamp='FFC766', sun=('F5DCFF',2.9), amb=.6, lampk=1.8),
 'emerald': dict(bg='DDD6C6', shallow='6FD9AE', mid='16866F', deep='06352F', rock='5E8278', sand='F3E3B4', cut='2C5B50', cut2='4F8A76',
   grass='A8C94A', roof='E4452F', wall='FFF9EA', sub='E4452F', sub2='FFF9EA', coral=['FF7D5C','FFC44A','F2A0B5','F3E9D2'], kelp='6CB33F',
   lamp='FFDB80', sun=('FFF2D4',3.5), amb=.75, lampk=1.0),
}
# same world as violet, only the light and the sky change
P['dawn'] = dict(P['violet'], bg='D2A3AE', shallow='7FD6E8', mid='4C86DC', deep='33277F', rock='8A74C2', sand='FBE0D2', wall='FFF1E8', sun=('FFDCC2',3.4), amb=.7, lampk=1.2, face='FFFFFF')
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def ss(a,b,x):
    t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
def lerp(a,b,t): return a+(b-a)*t

def ground(x,y):
    a=(x+W)/(2*W); b=(W-y)/(2*W)
    s=math.hypot(a,b)
    s+=.055*noise.noise(Vector((x*.55,y*.55,3.1)))+.02*noise.noise(Vector((x*1.7,y*1.7,8)))
    pts=[(0,1.25),(.27,1.0),(.33,.22),(.40,-.25),(.44,-1.25),(.57,-1.55),(.62,-2.9),(.78,-3.3),(.83,-4.7),(1.5,-5.2)]
    h=pts[-1][1]
    for (s0,h0),(s1,h1) in zip(pts,pts[1:]):
        if s<=s1: h=lerp(h0,h1,ss(s0,s1,s)); break
    return h+.10*noise.noise(Vector((x*1.3,y*1.3,0)))
def wave(x,y):
    r=lambda p:(1-abs(math.sin(p)))**1.4
    return .17*r(.95*x+.35*y+.4)+.10*r(-.5*x+1.2*y+1.1)+.03*math.sin(3*x+2*y)-.08

def build(pal):
    pal.setdefault('face','FFFFFF')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rnd=random.Random(4821); C=pal; sc=bpy.context.scene; col=sc.collection
    mats={}
    def fogged(nt,shader):
        """fog by the exact distance the view ray travels inside the box; the web version can do the same"""
        N=nt.nodes; L=nt.links
        def m(op,a,b=None,clamp=False):
            n=N.new('ShaderNodeMath'); n.operation=op; n.use_clamp=clamp
            for i,v in enumerate((a,b)):
                if v is None: continue
                if isinstance(v,(int,float)): n.inputs[i].default_value=v
                else: L.new(v,n.inputs[i])
            return n.outputs[0]
        g=N.new('ShaderNodeNewGeometry'); p=N.new('ShaderNodeSeparateXYZ'); i=N.new('ShaderNodeSeparateXYZ')
        L.new(g.outputs['Position'],p.inputs[0]); L.new(g.outputs['Incoming'],i.inputs[0])
        tx=m('DIVIDE',m('SUBTRACT',W,p.outputs[0]),m('MAXIMUM',i.outputs[0],1e-3))
        ty=m('DIVIDE',m('ADD',p.outputs[1],W),m('MAXIMUM',m('MULTIPLY',i.outputs[1],-1),1e-3))
        tz=m('DIVIDE',m('SUBTRACT',.05,p.outputs[2]),m('MAXIMUM',i.outputs[2],1e-3))
        t=m('MAXIMUM',m('MINIMUM',m('MINIMUM',tx,ty),tz),0)
        f=m('SUBTRACT',1,m('EXPONENT',m('MULTIPLY',t,-.155)))
        r=N.new('ShaderNodeValToRGB'); L.new(m('DIVIDE',p.outputs[2],BOT,True),r.inputs[0])
        e=r.color_ramp.elements; e[0].color=lin(C['shallow']); e[1].color=lin(C['deep']); e[1].position=.86
        k=e.new(.36); k.color=lin(C['mid'])
        em=N.new('ShaderNodeEmission'); L.new(r.outputs[0],em.inputs[0]); em.inputs[1].default_value=.95
        mx=N.new('ShaderNodeMixShader'); L.new(f,mx.inputs[0]); L.new(shader,mx.inputs[1]); L.new(em.outputs[0],mx.inputs[2])
        return mx.outputs[0]
    def mat(key,color,rough=.55,emit=0,colorsock=None,fog=True,caustic=True):
        if key in mats: return mats[key]
        M=bpy.data.materials.new(key); M.use_nodes=True; nt=M.node_tree; N=nt.nodes; L=nt.links; N.clear()
        o=N.new('ShaderNodeOutputMaterial'); b=N.new('ShaderNodeBsdfPrincipled')
        b.inputs['Roughness'].default_value=rough; b.inputs['Base Color'].default_value=lin(color)
        if emit: b.inputs['Emission Color'].default_value=lin(color); b.inputs['Emission Strength'].default_value=emit
        if colorsock: L.new(colorsock(nt),b.inputs['Base Color'])
        sh=b.outputs[0]
        if caustic and not emit:
            g=N.new('ShaderNodeNewGeometry'); v=N.new('ShaderNodeTexVoronoi'); v.feature='SMOOTH_F1'; v.inputs['Scale'].default_value=1.9
            nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.2
            mp=N.new('ShaderNodeVectorMath'); mp.operation='MULTIPLY'; mp.inputs[1].default_value=(1,1,.25)
            ad=N.new('ShaderNodeVectorMath'); ad.operation='ADD'
            L.new(g.outputs['Position'],mp.inputs[0]); L.new(mp.outputs[0],ad.inputs[0]); L.new(g.outputs['Position'],nz.inputs[0]); L.new(nz.outputs['Color'],ad.inputs[1]); L.new(ad.outputs[0],v.inputs[0])
            rr=N.new('ShaderNodeMapRange'); rr.interpolation_type='SMOOTHSTEP'; rr.inputs[1].default_value=.42; rr.inputs[2].default_value=.72; L.new(v.outputs[0],rr.inputs[0])
            sn=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],sn.inputs[0])
            sp=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],sp.inputs[0])
            dz=N.new('ShaderNodeMapRange'); dz.inputs[1].default_value=-4.6; dz.inputs[2].default_value=-.4; dz.inputs[4].default_value=.55; L.new(sp.outputs[2],dz.inputs[0])
            ab=N.new('ShaderNodeMath'); ab.operation='LESS_THAN'; ab.inputs[1].default_value=-.1; L.new(sp.outputs[2],ab.inputs[0])
            q=None
            for s in (rr.outputs[0],dz.outputs[0],ab.outputs[0]):
                if q is None: q=N.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.use_clamp=True; L.new(sn.outputs[2],q.inputs[0]); L.new(s,q.inputs[1])
                else:
                    z=N.new('ShaderNodeMath'); z.operation='MULTIPLY'; L.new(q.outputs[0],z.inputs[0]); L.new(s,z.inputs[1]); q=z
            b.inputs['Emission Color'].default_value=lin(C['shallow']); L.new(q.outputs[0],b.inputs['Emission Strength'])
        L.new(fogged(nt,sh) if fog else sh,o.inputs[0]); mats[key]=M; return M
    def glow(key,color,alpha,strength=1,grad=None):
        """additive-looking translucent sheet; grad = generated axis to fade along"""
        M=bpy.data.materials.new(key); M.use_nodes=True; nt=M.node_tree; N=nt.nodes; L=nt.links; N.clear()
        o=N.new('ShaderNodeOutputMaterial'); mx=N.new('ShaderNodeMixShader'); t=N.new('ShaderNodeBsdfTransparent'); e=N.new('ShaderNodeEmission')
        e.inputs[0].default_value=lin(color); e.inputs[1].default_value=strength; mx.inputs[0].default_value=alpha
        L.new(t.outputs[0],mx.inputs[1]); L.new(e.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],o.inputs[0])
        if grad:
            a=N.new('ShaderNodeAttribute'); a.attribute_name='fade'; mm=N.new('ShaderNodeMath'); mm.operation='MULTIPLY'; mm.inputs[1].default_value=alpha
            L.new(a.outputs['Fac'],mm.inputs[0]); L.new(mm.outputs[0],mx.inputs[0])
        return M
    def mesh(name,v,f,m,smooth=False,bevel=0,parent=None,noshadow=False):
        me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.validate(); 
        bm=bmesh.new(); bm.from_mesh(me)
        if not noshadow: bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        bm.to_mesh(me); bm.free()
        ob=bpy.data.objects.new(name,me); col.objects.link(ob); me.materials.append(m)
        if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
        if bevel: b=ob.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=3; b.limit_method='ANGLE'
        if parent: ob.parent=parent
        if noshadow: ob.visible_shadow=False; ob.visible_diffuse=False
        return ob
    def prim(kind,m,loc=(0,0,0),scale=(1,1,1),rot=(0,0,0),bevel=0,smooth=True,parent=None,seg=32,r2=None,sub=3,jit=0):
        bm=bmesh.new()
        if kind=='cube': bmesh.ops.create_cube(bm,size=1); smooth=False
        elif kind=='sph': bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=1)
        elif kind=='ico': bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
        else: bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=1,radius2=1 if r2 is None else r2,depth=1)
        if jit:
            o=Vector((rnd.random()*50,)*3)
            for v in bm.verts: v.co*=1+jit*noise.noise(v.co*1.4+o)*2
        me=bpy.data.meshes.new(kind); bm.to_mesh(me); bm.free(); me.materials.append(m)
        ob=bpy.data.objects.new(kind,me); col.objects.link(ob); ob.location=loc; ob.scale=scale; ob.rotation_euler=rot
        if smooth and kind in('sph','ico'): me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
        if smooth and kind=='cyl':
            for p in me.polygons: p.use_smooth=abs(p.normal.z)<.9
        if bevel: b=ob.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=3; b.limit_method='ANGLE'
        if parent: ob.parent=parent
        return ob
    def tube(paths,m,parent=None,res=3,flat=1):
        cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=res; cu.use_fill_caps=True
        for pts in paths:
            s=cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_smooth=True
            for q,(c,r) in zip(s.points,pts): q.co=(*c,1); q.radius=r
        cu.materials.append(m); ob=bpy.data.objects.new('t',cu); col.objects.link(ob)
        if parent: ob.parent=parent
        return ob
    # ---------- rock block
    n=110; v=[];f=[]
    for j in range(n+1):
        for i in range(n+1):
            x=-W+2*W*i/n; y=-W+2*W*j/n; v.append((x,y,ground(x,y)))
    idx=lambda i,j:j*(n+1)+i
    for j in range(n):
        for i in range(n): f.append((idx(i,j),idx(i+1,j),idx(i+1,j+1),idx(i,j+1)))
    ring=[idx(i,0) for i in range(n)]+[idx(n,j) for j in range(n)]+[idx(i,n) for i in range(n,0,-1)]+[idx(0,j) for j in range(n,0,-1)]
    base=len(v)
    for r in ring: v.append((v[r][0],v[r][1],BOT))
    k=len(ring)
    for q in range(k): f.append((ring[q],base+q,base+(q+1)%k,ring[(q+1)%k]))
    f.append(tuple(base+q for q in range(k-1,-1,-1)))
    def rockcol(nt):
        N=nt.nodes; L=nt.links
        def mr(s,a,b):
            r=N.new('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; r.inputs[1].default_value=a; r.inputs[2].default_value=b; L.new(s,r.inputs[0]); return r.outputs[0]
        def mix(fac,a,b):
            m=N.new('ShaderNodeMix'); m.data_type='RGBA'; L.new(fac,m.inputs[0])
            for s,i in((a,6),(b,7)):
                if isinstance(s,str): m.inputs[i].default_value=lin(s)
                else: L.new(s,m.inputs[i])
            return m.outputs[2]
        g=N.new('ShaderNodeNewGeometry'); p=N.new('ShaderNodeSeparateXYZ'); q=N.new('ShaderNodeSeparateXYZ')
        L.new(g.outputs['Position'],p.inputs[0]); L.new(g.outputs['Normal'],q.inputs[0])
        c=mix(mr(q.outputs[2],.72,.9),C['rock'],C['sand'])
        up=N.new('ShaderNodeMath'); up.operation='MULTIPLY'; L.new(mr(p.outputs[2],.45,.6),up.inputs[0]); L.new(mr(q.outputs[2],.5,.7),up.inputs[1])
        c=mix(up.outputs[0],c,C['grass'])
        # strata on the two cut faces
        wv=N.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value=.6; L.new(g.outputs['Position'],wv.inputs[0])
        z=N.new('ShaderNodeMath'); z.operation='MULTIPLY_ADD'; z.inputs[1].default_value=.9; L.new(wv.outputs[0],z.inputs[0]); L.new(p.outputs[2],z.inputs[2])
        fr=N.new('ShaderNodeMath'); fr.operation='FRACT'; s2=N.new('ShaderNodeMath'); s2.operation='MULTIPLY'; s2.inputs[1].default_value=1.5; L.new(z.outputs[0],s2.inputs[0]); L.new(s2.outputs[0],fr.inputs[0])
        st=mix(mr(fr.outputs[0],.5,.54),C['cut'],C['cut2'])
        cx=N.new('ShaderNodeMath'); cx.operation='GREATER_THAN'; cx.inputs[1].default_value=W-.012; L.new(p.outputs[0],cx.inputs[0])
        cy=N.new('ShaderNodeMath'); cy.operation='LESS_THAN'; cy.inputs[1].default_value=-W+.012; L.new(p.outputs[1],cy.inputs[0])
        cc=N.new('ShaderNodeMath'); cc.operation='MAXIMUM'; L.new(cx.outputs[0],cc.inputs[0]); L.new(cy.outputs[0],cc.inputs[1])
        return mix(cc.outputs[0],c,st)
    rk=mesh('rock',v,f,mat('rock',C['rock'],.75,colorsock=rockcol))
    d=rk.modifiers.new('d','DECIMATE'); d.ratio=.16
    # ---------- water top + cut faces
    n=150; v=[];f=[];sh=[]
    for j in range(n+1):
        for i in range(n+1):
            x=-W+2*W*i/n; y=-W+2*W*j/n; h=ground(x,y); v.append((x,y,wave(x,y)*(1-.6*ss(-1.5,0,h)))); sh.append(h)
    for j in range(n):
        for i in range(n): f.append((idx2:=j*(n+1)+i,idx2+1,idx2+n+2,idx2+n+1))
    M=bpy.data.materials.new('top'); M.use_nodes=True; nt=M.node_tree; N=nt.nodes; L=nt.links; b=N['Principled BSDF']
    a=N.new('ShaderNodeAttribute'); a.attribute_name='shore'; r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.2; g=N.new('ShaderNodeNewGeometry'); L.new(g.outputs['Position'],nz.inputs[0])
    add=N.new('ShaderNodeMath'); add.operation='MULTIPLY_ADD'; add.inputs[1].default_value=.16; L.new(nz.outputs[0],add.inputs[0]); L.new(a.outputs['Fac'],add.inputs[2]); L.new(add.outputs[0],r.inputs[0])
    mid=[lerp(p,q,.45) for p,q in zip(lin(C['mid']),lin(C['shallow']))]
    e[0].position=.0; e[0].color=mid; e[1].position=.86; e[1].color=lin(C['shallow'])
    for ps,cc in((.45,mid),(.93,(1,1,1,1)),(.875,lin(C['shallow']))): q=e.new(ps); q.color=cc
    # crest highlight
    sx=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],sx.inputs[0]); cr=N.new('ShaderNodeMapRange'); cr.interpolation_type='SMOOTHSTEP'
    cr.inputs[1].default_value=.06; cr.inputs[2].default_value=.2; cr.inputs[4].default_value=.75; L.new(sx.outputs[2],cr.inputs[0])
    mxx=N.new('ShaderNodeMix'); mxx.data_type='RGBA'; L.new(cr.outputs[0],mxx.inputs[0]); L.new(r.outputs[0],mxx.inputs[6]); mxx.inputs[7].default_value=[lerp(c,1,.65) for c in lin(C['shallow'])]
    L.new(mxx.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.22
    top=mesh('top',v,f,M,smooth=True); top.visible_shadow=False
    at=top.data.attributes.new('shore','FLOAT','POINT'); at.data.foreach_set('value',[ss(-2.2,.12,h) for h in sh])
    for face in 'xy':
        v=[];f=[];fd=[]; n=80; mrow=14
        for i in range(n+1):
            u=-W+2*W*i/n; x,y=(W+.004,u) if face=='x' else (u,-W-.004); h=ground(x,y); t=wave(x,y)
            for j in range(mrow+1):
                z=lerp(t,min(h,t),(j/mrow)**2); v.append((x,y,z)); fd.append(max(.10,1-(t-z)/.09) if t-z<.09 else .07+.09*math.exp(-(t-z)))
        for i in range(n):
            for j in range(mrow): p=i*(mrow+1)+j; f.append((p,p+mrow+1,p+mrow+2,p+1))
        o=mesh('face',v,f,glow('face'+face,C['face'],.6,.9,True),noshadow=True); o.data.attributes.new('fade','FLOAT','POINT').data.foreach_set('value',fd)
    # back walls of water, so the volume has a body where there is no rock behind
    bw=mat('back',C['mid'],1,caustic=False)
    for face in 'xy':
        v=[];f=[]; n=60
        for i in range(n+1):
            u=-W+2*W*i/n; x,y=(-W+.01,u) if face=='x' else (u,W-.01); v+=[(x,y,BOT),(x,y,wave(x,y))]
        for i in range(n): f.append((2*i,2*i+2,2*i+3,2*i+1))
        mesh('bk',v,f,bw,noshadow=True)
    e=tube([[((W,-W,wave(W,-W)),.014),((W,-W,ground(W,-W)),.010)]],glow('edge','FFFFFF',.3,1)); e.visible_shadow=False
    # ---------- light shafts (dir from upper left/back)
    for (x,y,w,ln) in ((-.5,-.6,.32,3.8),(.5,-1.2,.5,4.6),(1.5,-.3,.28,4.0),(-.2,-2.3,.35,4.4),(-1.2,-2.0,.35,3.4)):
        dx=.32*ln; r=Vector((.8,.6,0)); a0=Vector((x,y,-.02)); a1=a0+Vector((dx*.5,-dx*.1,-ln)); v=[];f=[];fd=[]
        for j in range(13):
            t=j/12; c=a0.lerp(a1,t); ww=w*(1+t*.9)
            for i in range(9): u=i/8*2-1; v.append(tuple(c+r*u*ww*.5)); fd.append((1-u*u)*(1-t)**1.3)
        for j in range(12):
            for i in range(8): p=j*9+i; f.append((p,p+1,p+10,p+9))
        o=mesh('shaft',v,f,glow('shaft',C['shallow'],.38,1.3,True),noshadow=True); o.data.attributes.new('fade','FLOAT','POINT').data.foreach_set('value',fd)
    # ---------- island
    wood=mat('wood','8A5A3C'); cream=mat('cream',C['wall'],.6); roof=mat('roof',C['roof'],.45); dark=mat('dark','2A2E4A',.5)
    lampm=mat('lampm',C['lamp'],.4,emit=1.5,fog=False)
    def light(loc,power,size=.08,color=None,typ='POINT'):
        l=bpy.data.lights.new('l',typ); l.energy=power; l.color=lin(color or C['lamp'])[:3]
        if typ!='SUN': l.shadow_soft_size=size
        o=bpy.data.objects.new('l',l); col.objects.link(o); o.location=loc; return o
    lx,ly=-1.95,1.75; z0=ground(lx,ly)-.05
    for i in range(5):
        r0=.40-.035*i; prim('cyl',roof if i%2 else cream,(lx,ly,z0+.2+.4*i),(r0,r0,.4),r2=(r0-.035)/r0)
    zt=z0+2.0
    prim('cyl',dark,(lx,ly,zt+.04),(.36,.36,.08),bevel=.02); prim('cyl',lampm,(lx,ly,zt+.24),(.17,.17,.32)); 
    for k in range(6): an=k*math.pi/3; prim('cyl',dark,(lx+.2*math.cos(an),ly+.2*math.sin(an),zt+.24),(.018,.018,.34),seg=8)
    prim('cyl',roof,(lx,ly,zt+.53),(.33,.33,.26),r2=.12); prim('sph',lampm,(lx,ly,zt+.69),(.05,.05,.05)); light((lx,ly,zt+.24),30*C['lampk'],.15)
    # cottage, gable toward the camera
    ho=bpy.data.objects.new('house',None); col.objects.link(ho); hx,hy=-.95,2.0; ho.location=(hx,hy,ground(hx,hy)-.06); ho.rotation_euler=(0,0,.35)
    a,bh,dp=.36,.5,.42
    mesh('w',[(-a,-dp,0),(a,-dp,0),(a,-dp,bh),(0,-dp,bh+.42),(-a,-dp,bh),(-a,dp,0),(a,dp,0),(a,dp,bh),(0,dp,bh+.42),(-a,dp,bh)],
      [(0,1,2,3,4),(9,8,7,6,5),(0,5,6,1),(1,6,7,2),(2,7,8,3),(3,8,9,4),(4,9,5,0)],cream,bevel=.015,parent=ho)
    for s in(-1,1): 
        o=prim('cube',roof,(s*.235,0,bh+.215),(.64,1.06,.075),(0,s*.86,0),bevel=.025,parent=ho)
    prim('cube',wood,(0,-dp-.01,.17),(.2,.04,.34),bevel=.012,parent=ho); prim('cyl',lampm,(0,-dp-.012,.56),(.085,.085,.03),(math.pi/2,0,0),parent=ho)
    prim('cube',lampm,(a+.005,-.05,.27),(.03,.2,.18),bevel=.01,parent=ho); prim('cube',cream,(.2,.18,bh+.42),(.13,.13,.36),bevel=.015,parent=ho)
    # trees
    tr=mat('tree',C['grass'],.8); tr2=mat('tree2',C['kelp'],.8)
    for x,y,s in((-2.6,1.0,.9),(-1.5,2.65,1.2),(-2.65,2.5,1.05),(-.45,2.65,.85),(-1.35,1.25,.62)):
        z=ground(x,y); prim('cyl',wood,(x,y,z+.1),(.045,.045,.3),seg=10)
        for i in range(3): prim('cyl',tr2 if s>1 else tr,(x,y,z+(.34+.24*i)*s),((.30-.075*i)*s,)*2+(.36*s,),(0,0,i),r2=.08,seg=9,bevel=.02,smooth=False)
    # jetty
    for i in range(7): prim('cube',wood,(-.62+.0*i,.95-.17*i,.24),(.42,.145,.05),(0,0,.02*(i%3-1)),bevel=.012)
    for s in(-1,1):
        for i in(1,4,6): prim('cyl',wood,(-.62+s*.2,.95-.17*i,.02),(.035,.035,.75),seg=10)
    px,py=-.42,-.07; prim('cube',wood,(px,py,.62),(.05,.05,.8),bevel=.01); prim('sph',lampm,(px,py,1.06),(.07,.07,.085)); light((px,py,1.06),5*C['lampk'],.06)
    # ---------- reef
    cm=[mat('coral%d'%i,c,.5) for i,c in enumerate(C['coral'])]; km=mat('kelp',C['kelp'],.6); rm=mat('stone',C['rock'],.75); sm=mat('stone2',C['sand'],.75)
    def branch(x,y,z,s,m):
        paths=[]
        def go(p,d,r,l,dep):
            pts=[(tuple(p),r)]
            for k in range(3):
                d=(d+Vector((rnd.uniform(-.25,.25),rnd.uniform(-.25,.25),.12))).normalized(); p=p+d*l/3; pts.append((tuple(p),r*(1-.12*(k+1))))
            paths.append(pts)
            if dep: 
                for sgn in(-1,1): go(p,(d+Vector((sgn*rnd.uniform(.4,.8),rnd.uniform(-.5,.5),.1))).normalized(),r*.72,l*.78,dep-1)
            else: tips.append((p,r*.75))
        tips=[]
        for k in range(3): an=k*2.1+rnd.random(); go(Vector((x,y,z-.05)),Vector((math.cos(an)*.55,math.sin(an)*.55,1)).normalized(),.062*s,.36*s,2)
        tube(paths,m)
        for p,r in tips: prim('sph',m,p,(r,)*3,seg=10)
    def tubes(x,y,z,s,m):
        for k in range(6):
            an=k*1.05+rnd.random()*.5; d=.0 if k==0 else .15*s; h=rnd.uniform(.25,.6)*s; X,Y=x+d*math.cos(an),y+d*math.sin(an); r=.075*s
            prim('cyl',m,(X,Y,z+h/2-.03),(r*.8,r*.8,h),r2=1.35,seg=16,bevel=.012); prim('cyl',dark,(X,Y,z+h-.028),(r*.72,r*.72,.006),seg=16)
    def kelp(x,y,z,s):
        ps=[]
        for k in range(5):
            ph=rnd.random()*6; X=x+rnd.uniform(-.16,.16); Y=y+rnd.uniform(-.16,.16); h=rnd.uniform(.7,1.3)*s
            ps.append([((X+.08*math.sin(ph+t*.7)*t/4,Y+.05*math.cos(ph+t*.6)*t/4,z-.05+h*t/9),.042*s*math.sin(math.pi*min(1,.25+t/9*.75))+.004) for t in range(10)])
        tube(ps,km)
    used=[]
    def free(x,y,r):
        if any((x-a)**2+(y-b)**2<(r+c)**2 for a,b,c in used): return False
        used.append((x,y,r)); return True
    used+=[(1.45,-1.75,.5),(-.62,.4,.35)]
    for t in range(1500):
        x,y=rnd.uniform(-W+.36,W-.36),rnd.uniform(-W+.36,W-.36); z=ground(x,y)
        slope=math.hypot(ground(x+.08,y)-ground(x-.08,y),ground(x,y+.08)-ground(x,y-.08))/.16
        if z>-.7 or slope>.75: continue
        s=rnd.uniform(.75,1.35)*(1.1 if z<-2.4 else .85); 
        if not free(x,y,.24*s): continue
        k=rnd.random(); m=rnd.choice(cm)
        if k<.30 and max(abs(x),abs(y))<W-.62: branch(x,y,z,s,m)
        elif k<.48: tubes(x,y,z,s,m)
        elif k<.64: kelp(x,y,z,s*1.1)
        elif k<.78: prim('ico',m,(x,y,z+.08*s),(.24*s,.24*s,.19*s),jit=.10,sub=4)
        else:
            prim('ico',rnd.choice((rm,sm)),(x,y,z+.06),(.26*s,.22*s,.2*s),(0,0,rnd.random()*6),jit=.2,sub=2,smooth=False,bevel=.02)
        if len(used)>90: break
    # ---------- arcade cabinet lying on the sea floor: the "game" treasure
    ar=bpy.data.objects.new('arc',None); col.objects.link(ar); ax,ay=1.45,-1.75; ar.location=(ax,ay,ground(ax,ay)-.12); ar.rotation_euler=(.10,-.16,.62); ar.scale=(1.05,)*3
    am=mat('arc',C['sub'],.45); prof=[(-.32,0),(.36,0),(.36,1.35),(-.22,1.35),(-.30,1.12),(-.10,1.05),(-.16,.72),(-.42,.62),(-.42,.5),(-.32,.46)]
    v=[(-.3,y,z) for y,z in prof]+[(.3,y,z) for y,z in prof]; q=len(prof)
    mesh('cab',v,[tuple(range(q)),tuple(range(2*q-1,q-1,-1))]+[(i,i+q,(i+1)%q+q,(i+1)%q) for i in range(q)],am,bevel=.02,parent=ar)
    scr=mat('scr',C['coral'][0],.3,emit=1.1); mesh('scr',[(-.24,-.115,1.02),(.24,-.115,1.02),(.24,-.168,.75),(-.24,-.168,.75)],[(0,1,2,3)],scr,parent=ar)
    px=mat('px','FFFFFF',.3,emit=4)
    for i,row in enumerate(("0110110","1111111","1111111","0111110","0011100","0001000")):
        for j,ch in enumerate(row):
            if ch=='1': u=(j-3)*.034; t=.2+i*.115; prim('cube',px,(u,-.122-.053*t,1.02-.27*t),(.03,.012,.03),(.19,0,0),parent=ar)
    mesh('mq',[(-.25,-.268,1.31),(.25,-.268,1.31),(.25,-.312,1.16),(-.25,-.312,1.16)],[(0,1,2,3)],lampm,parent=ar)
    prim('cyl',dark,(-.13,-.31,.72),(.014,.014,.14),parent=ar,seg=8); prim('sph',mat('joy',C['coral'][1],.3),(-.13,-.31,.8),(.04,)*3,parent=ar)
    light((ax-.35,ay-.55,ground(ax,ay)+.85),9*C['lampk'],.15,C['coral'][0])
    # ---------- submarine. local -x = nose
    su=bpy.data.objects.new('sub',None); col.objects.link(su); su.location=(1.12,-2.0,-1.95); su.rotation_euler=(0,-.10,.52); su.scale=(1.12,)*3
    s1=mat('sub1',C['sub'],.32,caustic=False); s2=mat('sub2',C['sub2'],.4,caustic=False); gl=mat('gl',C['lamp'],.12,emit=1.15); br=mat('br','6B4A3A',.35,caustic=False)
    prim('sph',s1,(0,0,0),(.92,.50,.50),parent=su,seg=64)
    prim('cyl',s2,(-.02,0,0),(.505,.505,.13),(0,math.pi/2,0),parent=su,seg=64,bevel=.02)
    prim('cyl',s1,(.05,0,.55),(.27,.21,.42),parent=su,seg=48,bevel=.05); prim('cyl',s2,(.05,0,.76),(.30,.24,.06),parent=su,seg=48,bevel=.02)
    tube([[((.12,0,.7),.028),((.12,0,1.12),.028),((.06,0,1.17),.03),((-.08,0,1.17),.036)]],br,parent=su); prim('cyl',gl,(-.09,0,1.17),(.03,.03,.02),(0,math.pi/2,0),parent=su)
    for sg in(-1,1):
        for x,r in((-.40,.155),(.27,.115),(.55,.075)):
            y=sg*.5*math.sqrt(1-(x/.92)**2); an=math.atan2(x/.92**2,abs(y)/.25)
            for m_,R,dd in((br,r*1.28,-.01),(gl,r,.02)):
                prim('cyl',m_,(x+dd*math.sin(an),y+sg*dd,0.05),(R,R,.07),(math.pi/2,0,sg*an),parent=su,seg=32,bevel=.015)
    prim('cyl',gl,(-.895,0,-.05),(.13,.13,.08),(0,math.pi/2,0),parent=su,bevel=.02); prim('cyl',br,(-.86,0,-.05),(.17,.17,.08),(0,math.pi/2,0),parent=su,bevel=.02)
    prim('cyl',br,(.95,0,0),(.09,.09,.2),(0,math.pi/2,0),parent=su,r2=.7,bevel=.01)
    for k in range(4): 
        an=k*math.pi/2+.4; prim('sph',s2,(1.03,.17*math.cos(an),.17*math.sin(an)),(.03,.07,.16),(an+math.pi/2+math.pi,0,.5),parent=su,seg=16)
    for an in(0,math.pi/2,math.pi,-math.pi/2):
        prim('cube',s1,(.72,.36*math.cos(an),.36*math.sin(an)),(.3,.34 if abs(math.cos(an))>.5 else .06,.34 if abs(math.sin(an))>.5 else .06),bevel=.028,parent=su)
    light((-.9+1.12,-4.6,-.9),150*max(.5,C['lampk']*.8),.5,C['sub2'])  # fill so the sub keeps its colour at night
    # headlamp cone
    n=48; v=[];f=[];fd=[]
    for j in range(21):
        t=j/20*.8
        for i in range(n): an=i*2*math.pi/n; R=.11+.62*t; v.append((-.95-2.6*t,R*math.cos(an),-.05-.35*t+R*math.sin(an))); fd.append((1-t/.8)**1.5 if t<.8 else 0)
    for j in range(20):
        for i in range(n): p=j*n+i; q=j*n+(i+1)%n; f.append((p,q,q+n,p+n))
    o=mesh('cone',v,f,glow('cone',C['lamp'],.34,1.25,True),smooth=True,noshadow=True); o.data.attributes.new('fade','FLOAT','POINT').data.foreach_set('value',fd); o.parent=su
    sp=light((-1.02,0,-.05),260*C['lampk'],.05,typ='SPOT'); sp.data.spot_size=.75; sp.data.spot_blend=.7; sp.parent=su; sp.rotation_euler=(0,math.pi/2-.13,0)
    # ---------- life
    fm=[mat('fish%d'%i,c,.45,caustic=False) for i,c in enumerate((C['sub2'],C['coral'][1],C['coral'][2]))]
    def fish(x,y,z,s,an,m):
        e=bpy.data.objects.new('f',None); col.objects.link(e); e.location=(x,y,z); e.rotation_euler=(0,rnd.uniform(-.15,.15),an); e.scale=(s,)*3
        prim('sph',m,(0,0,0),(.17,.06,.10),parent=e,seg=20); prim('cyl',m,(.19,0,0),(.03,.10,.13),(0,-math.pi/2,0),r2=.15,parent=e,seg=12)
        prim('sph',dark,(-.105,-.045,.025),(.018,)*3,parent=e,seg=8)
    for k in range(11): fish(-1.2+rnd.uniform(-.75,.75),-2.2+rnd.uniform(-.4,.4),-1.75+rnd.uniform(-.38,.38),rnd.uniform(.7,1.0),.5+rnd.uniform(-.15,.15),fm[0])
    for k in range(5): fish(2.5+rnd.uniform(-.2,.2),.6+rnd.uniform(-.8,.8),-3.0+rnd.uniform(-.4,.4),rnd.uniform(.8,1.15),2.2+rnd.uniform(-.3,.3),fm[1])
    jm=glow('jelly',C['coral'][3],.6,1.5); 
    for x,y,z,s in((-.6,-2.5,-3.55,1),(-1.5,-2.65,-3.05,.7),(2.6,1.7,-1.9,.75)):
        o=prim('sph',jm,(x,y,z),(.17*s,.17*s,.15*s),seg=24); o.visible_shadow=False
        tube([[((x+.09*s*math.cos(a),y+.09*s*math.sin(a),z-.06*s-t*.07*s),.010*s) if t%2 else ((x+.12*s*math.cos(a),y+.12*s*math.sin(a),z-.06*s-t*.07*s),.012*s) for t in range(7)] for a in(0,1.2,2.5,3.8,5)],jm)
    bm_=glow('bub','FFFFFF',.55,1)
    for k in range(34):
        t=rnd.random(); q=su.matrix_basis@Vector((1.1,0,.1)); r=rnd.uniform(.012,.045)
        o=prim('sph',bm_,(q.x+rnd.uniform(-.13,.13)+.1*t,q.y+rnd.uniform(-.13,.13),lerp(q.z,-.1,t)),(r,)*3,seg=12); o.visible_shadow=False
    # ---------- clouds, only a couple, chunky
    cl=mat('cloud','FFFFFF' if C['amb']>.5 else '5B6CA8',.9,fog=False,caustic=False)
    for X,Y,Z,S in((-3.3,.2,3.2,.8),(1.5,2.4,2.9,1.0)):
        for dx,dz,r in((0,0,.34),(.34,-.05,.26),(-.34,-.06,.25),(.6,-.12,.16),(.12,.18,.24)): prim('sph',cl,(X+dx*S*.8,Y+dx*S*.6,Z+dz*S),(r*S,)*3)
    # ---------- studio
    bg=bpy.data.materials.new('bg'); bg.use_nodes=True; bb=bg.node_tree.nodes['Principled BSDF']; bb.inputs['Base Color'].default_value=lin(C['bg']); bb.inputs['Roughness'].default_value=1; bb.inputs['Specular IOR Level'].default_value=0
    cam_az=math.radians(38); fwd=Vector((-math.sin(cam_az),math.cos(cam_az),0)); rt=Vector((fwd.y,-fwd.x,0)); v=[];f=[]
    prof=[(-40,0),(9,0)]+[(9+9*math.sin(a),9-9*math.cos(a)) for a in [i*math.pi/24 for i in range(1,13)]]+[(18,45)]
    for dd,z in prof:
        for s in(-60,60): v.append(tuple(fwd*dd+rt*s+Vector((0,0,BOT-.005+z))))
    for i in range(len(prof)-1): f.append((2*i,2*i+1,2*i+3,2*i+2))
    mesh('cyc',v,f,bg,smooth=True)
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wb=wd.node_tree.nodes['Background']
    wb.inputs[0].default_value=[lerp(c,1,.55) for c in lin(C['bg'])]; wb.inputs[1].default_value=C['amb']*.85
    s=light((0,0,0),C['sun'][1]*.82,color=C['sun'][0],typ='SUN'); s.data.angle=.12; s.rotation_euler=Vector((.42,.62,-1)).to_track_quat('-Z','Y').to_euler()
    ar_=light((7,-9,5),1500*max(.6,C['amb']),color=C['shallow'],typ='AREA'); ar_.data.size=6; ar_.rotation_euler=(Vector((0,0,-2))-ar_.location).to_track_quat('-Z','Y').to_euler()
    # ---------- camera
    cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); sc.camera=cam
    cd.lens=70; el=math.radians(17); D=41.5; tgt=Vector((0,0,-1.72)); cam.location=tgt-fwd*D*math.cos(el)+Vector((0,0,D*math.sin(el)))
    cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler(); cd.shift_x=-.2
    if PHONE: cd.lens=67; cd.shift_x=0; cd.shift_y=.03
    sc.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices()
    for d in pr.devices: d.use=d.type=='OPTIX'
    cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.transparent_max_bounces=24; cy.max_bounces=6; cy.sample_clamp_indirect=4
    sc.render.resolution_x,sc.render.resolution_y=(1170,2340) if PHONE else (1920,1080); sc.render.resolution_percentage=PCT
    sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'

for name in (P if WHICH=='all' else WHICH.split(',')):
    build(P[name]); bpy.context.scene.render.filepath=f'{OUT}/{name}{"-m" if PHONE else ""}.png'; bpy.ops.render.render(write_still=True); print('DONE',name)
