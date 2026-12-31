from lib import *
import random
def caps(a,b,ra,rb=None,n=9):
    rb=ra if rb is None else rb;a,b=V(a),V(b);return [(a.lerp(b,i/(n-1)),(ra+(rb-ra)*i/(n-1),)*3) for i in range(n)]
def blob(parts,vox,it,mat,bake=False):
    """many ellipsoids fused into one skin"""
    bm=bmesh.new()
    for p in parts:
        c,r=p[0],p[1];m=Matrix.Translation(V(c))
        if len(p)>2:m=m@Euler(p[2]).to_matrix().to_4x4()
        bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1,matrix=m@Matrix.Diagonal((*r,1)))
    me=bpy.data.meshes.new('b');bm.to_mesh(me);bm.free();o=link(bpy.data.objects.new('b',me),mat)
    d=o.modifiers.new('r','REMESH');d.mode='VOXEL';d.voxel_size=vox;d.use_smooth_shade=True
    d=o.modifiers.new('s','SMOOTH');d.factor=.5;d.iterations=it
    if bake:
        g=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(g);nm=bpy.data.meshes.new_from_object(ev);o.modifiers.clear();o.data=nm
    return o
def strands(P,rad,mat,tip=.25):
    N,K,_=P.shape;h=bpy.data.hair_curves.new('h');h.add_curves([K]*N);h.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel())
    r=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT');t=np.linspace(0,1,K);r.data.foreach_set('value',np.tile(rad*(1-(1-tip)*t**2),N).astype(np.float32));h.materials.append(mat)
    o=bpy.data.objects.new('hair',h);S.collection.objects.link(o);o.parent=PAR[0];return o
def hairmat(name,mel=.93,red=.35,rough=.34):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.clear();o=n.new('ShaderNodeOutputMaterial');h=n.new('ShaderNodeBsdfHairPrincipled');h.parametrization='MELANIN'
    h.inputs['Melanin'].default_value=mel;h.inputs['Melanin Redness'].default_value=red;h.inputs['Roughness'].default_value=rough;h.inputs['Radial Roughness'].default_value=.4;h.inputs['Random Color'].default_value=.15;m.node_tree.links.new(h.outputs[0],o.inputs[0]);return m
def head(loc,rot,parent,s=1):
    """Solid hair and beard grown out of the skin itself, so there is no gap to see at any distance. No strands: the live page has the same head as the stills."""
    rng=np.random.default_rng(4);PAR[0]=empty(loc,rot,s,parent);sst=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1));ga=lambda v,w:np.exp(-(v/w)**2)
    p=[((0,-.014,.030),(.104,.124,.114)),((0,.030,-.035),(.090,.090,.098)),((0,.062,-.112),(.046,.044,.034)),((0,.045,-.095),(.074,.058,.036)),((0,.086,.050),(.070,.030,.040)),((0,.102,-.076),(.036,.022,.026))]
    for d in(-1,1):p+=[((d*.046,.061,-.032),(.040,.036,.042)),((d*.0165,.122,-.036),(.0125,.0125,.0105))]+caps((d*.016,.104,.036),(d*.060,.086,.040),.012,.008)+[((d*.062,.034,-.082),(.016,.040,.026))]
    p+=caps((0,.105,.026),(0,.129,-.024),.0085,.0130)+[((0,.134,-.030),(.0165,.0155,.0135)),((0,.114,-.0735),(.024,.012,.0055)),((0,.113,-.0855),(.021,.012,.0065))]+caps((0,-.022,-.06),(0,-.026,-.165),.056,.054)
    skin=M('skin','#b4714c',.46,sss=.18,bump=.12,scale=220,coat=.05);o=blob(p,.0030,11,skin,True);me=o.data
    n=len(me.vertices);co=np.empty(n*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3).astype(float);no=np.empty(n*3,np.float32);me.vertex_normals.foreach_get('vector',no);no=no.reshape(-1,3).astype(float);x,y,z=co.T;ax=np.abs(x)
    # how far each spot is inside the hair or the beard (metres, negative = bare skin)
    line=lambda v,xs,ys:np.interp(v,xs,ys);slope=lambda v,xs,ys:np.sqrt(1+((np.interp(v+.002,xs,ys)-np.interp(v-.002,xs,ys))/.004)**2)
    HX=[-.15,-.075,-.050,-.036,-.004,.004,.022,.034,.052,.085,.13];HY=[-.078,-.066,-.030,.034,.034,-.020,-.022,.050,.080,.088,.086]
    sH=(z-line(y,HX,HY)-.007*ga(ax-.062,.016)*(y>.03))/slope(y,HX,HY);sH=np.where((y<-.03)&(z<-.03),np.minimum(sH,(z+.078)),sH)
    CX=[-.02,.004,.024,.050,.080,.104,.13];CY=[-.004,.010,-.006,-.030,-.048,-.0545,-.0545]
    zm=z-.0045*np.clip(ax/.024,0,1.3)**2   # a small smile: mouth and beard lift at the corners
    sB=np.minimum.reduce([(line(y,CX,CY)-z)/slope(y,CX,CY),z+.150,y+.004-.25*np.clip(-.07-z,0,.1),np.where(z<-.132,y-.028,1)])
    hole=(np.sqrt((x/.029)**2+((zm+.0795)/.0115)**2)-1)*.0125;hole=np.where(y>.07,hole,1);sB=np.minimum(sB,hole)
    bare=np.where(y>.07,(np.sqrt(((ax-.020)/.009)**2+((z+.097)/.0055)**2)-1)*.0055,1);sB=np.minimum(sB,bare)
    ar=ax-.045;sE=np.minimum(.0052-.0022*sst(-.005,.030,ar)-np.abs(z-(.0425+.02*ar-3.0*np.clip(ar-.004,-.03,.05)**2)),.031-np.abs(ar));sE=np.where(y>.05,sE,-1)
    # skin tone: warm cheeks, lips, and dark roots under anything that grows
    at=me.color_attributes.new('tone','FLOAT_COLOR','POINT');c=np.tile(np.array(lin('#b87850')),(n,1));dk=np.array(lin('#1d1210'));mix=lambda c,k,to:c*(1-k[:,None])+np.array(to)*k[:,None]
    c=mix(c,.30*ga(ax-.055,.03)*ga(z+.03,.025)*(y>.03),lin('#b85f45'));c=mix(c,.35*ga(ax-.045,.022)*ga(z-.014,.014)*(y>.05),lin('#7a4630'))
    lp=np.where(y>.09,1-np.sqrt((x/.0235)**2+((zm+.0797)/.0085)**2),-1);c=mix(c,.8*sst(0,.25,lp),lin('#a9604f'));c=mix(c,.75*ga(zm+.0795,.0012)*(ax<.022)*(y>.09),lin('#3a1512'))
    c=mix(c,.95*sst(-.004,.004,sH),dk);c=mix(c,.88*sst(-.007,.005,sB),dk);c=mix(c,.8*sst(-.0025,.0015,sE),dk)
    at.data.foreach_set('color',c.astype(np.float32).ravel())
    def usetone(m):nt=m.node_tree;v=nt.nodes.new('ShaderNodeVertexColor');v.layer_name='tone';nt.links.new(v.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
    usetone(skin);fur=M('fur','#1a1210',.62);usetone(fur);F=np.array([list(q.vertices)+([q.vertices[2]] if len(q.vertices)==3 else []) for q in me.polygons])
    wob=lambda P,f,k:sum(np.sin(P@v*f*g+h)/g for v,g,h in((np.array((.6,.5,.62)),1,k),(np.array((-.7,.3,.65)),1.7,k+2),(np.array((.2,-.8,.56)),2.9,k+4)))/1.8
    def grow(field,thick,push,comb,lo,hi,groove,cut):
        """a skin of hair: its edge dips under the real skin, so the hairline is a clean curve and not a staircase"""
        keep=(field[F]>-cut).all(1);f=F[keep];ids=np.unique(f);back=np.full(n,-1);back[ids]=np.arange(len(ids));P,N=co[ids],no[ids];g=.5+.5*np.sin(comb[ids]);g2=.5+.5*np.sin(comb[ids]*2.37+1.3)
        rise=sst(-cut*.4,.016,field[ids])*thick[ids];Q=P+N*(rise*(1-groove*(1-(.65*g+.35*g2)))-.0022*(1-sst(-cut*.4,.004,field[ids])))[:,None]+push[ids]*sst(0,.02,field[ids])[:,None]
        me2=bpy.data.meshes.new('fur');me2.from_pydata(Q.tolist(),[],[[int(back[a]) for a in dict.fromkeys(q)] for q in f]);me2.update();a=me2.color_attributes.new('tone','FLOAT_COLOR','POINT');k=(.6*g+.4*g2)[:,None]**1.6;cc=np.array(lin(lo))*(1-k)+np.array(lin(hi))*k;a.data.foreach_set('color',cc.astype(np.float32).ravel())
        a=me2.attributes.new('comb','FLOAT','POINT');a.data.foreach_set('value',(comb[ids]*2.6).astype(np.float32));o2=link(bpy.data.objects.new('fur',me2),fur);d=o2.modifiers.new('s','SMOOTH');d.factor=.35;d.iterations=1
        for q in me2.polygons:q.use_smooth=True
        return o2
    top=sst(.045,.105,z);frontk=sst(-.02,.09,y)
    # combed up from the forehead, back, and over to one side; close at the sides and neck
    flow=np.stack([-.55*top+.0*x,-.75+0*x,.10*frontk-.75*(1-top)],1);flow-=no*(flow*no).sum(1)[:,None];flow/=np.linalg.norm(flow,axis=1)[:,None]+1e-9;perp=np.cross(flow,no)
    combH=(co*np.array((-.80*1,.60,0))).sum(1)*top*430+z*0+(1-top)*(y*.55+z*.25)*430+1.5*wob(co,60,0)
    thick=.0075+.020*top+.012*top*frontk+.004*top*(x>0)*sst(0,.05,x);lift=np.stack([-.006*top*frontk,-.004*top,.010*top*frontk],1)
    grow(sH,thick,lift,combH,'#080505','#1b1210',.38,.010)
    # full beard, longest at the chin, drawn down to a soft V
    chin=ga(x,.024)*sst(-.098,-.135,z)*sst(.02,.07,y);jaw=sst(-.06,-.12,z)
    combB=x*620*sst(.03,.08,y)+(y*.8)*620*(1-sst(.03,.08,y))+z*60*np.sign(x)+1.2*wob(co,80,1)
    grow(sB,.0032+.0042*jaw+.0010*(z>-.068)*(y>.085),np.stack([-.10*x*sst(-.10,-.14,z),.002*chin,-.0160*chin],1),combB,'#0a0706','#261a15',.40,.007)
    grow(sE,.0030+0*x,0*co,x*900+z*500,'#0b0706','#241815',.35,.0025)
    # locks over the shell: they give the outline its combed, uneven edge
    from mathutils.bvhtree import BVHTree
    tree=BVHTree.FromPolygons((co+no*thick[:,None]*sst(-.004,.016,sH)[:,None]+lift*sst(0,.02,sH)[:,None]).tolist(),[list(dict.fromkeys(q)) for q in F.tolist()]);vs=[];fs=[];st=[]
    cand=np.flatnonzero((sH>.0035)&(z>.050));rng.shuffle(cand);root=[]
    for i in cand:
        if all(((co[i]-co[j])**2).sum()>.0125**2 for j in root):root.append(i)
        if len(root)>=240:break
    for i in root:
        tp=float(top[i]);fr=float(frontk[i]);L=(.048+.062*tp+.012*fr)*rng.uniform(.8,1.15);w0=.0084*rng.uniform(.8,1.25);d=V(flow[i]+rng.normal(0,.09,3)+np.array((0,0,.35*fr*tp)));P=V(co[i]+no[i]*thick[i]*.55);m=11;e=len(vs);nn=V(no[i]);up0=.0008+.0022*tp*rng.uniform(.3,1)
        for k in range(m):
            t=k/(m-1);h=tree.find_nearest(P);nn=h[1];q=h[0]+nn*(up0*math.sin(math.pi*min(1,t*1.05))**.8-.0012*(1-t)-.0020*t*(1-tp*.6));dd=(d-nn*d.dot(nn)).normalized();u=dd.cross(nn).normalized();w=w0*(min(1,.35+t*3.2)*(1-t**2.2)+.03);b=w*.30
            vs+=[tuple(q+u*w),tuple(q+nn*b),tuple(q-u*w),tuple(q-nn*b)];st+=[9.5,0,-9.5,0];fl=tree.find_nearest(q)[0];j=int(np.argmin(((co-np.array(fl))**2).sum(1)));d=(d*.72+V(flow[j])*.28).normalized();P=q+dd*(L/(m-1))
        for k in range(m-1):
            for a in range(4):fs.append((e+k*4+a,e+k*4+(a+1)%4,e+k*4+4+(a+1)%4,e+k*4+4+a))
        fs+=[(e+3,e+2,e+1,e),tuple(e+(m-1)*4+a for a in range(4))]
    ob=mesh(vs,fs,M('locks','#120c0a',.6));a=ob.data.color_attributes.new('tone','FLOAT_COLOR','POINT');sh=np.repeat(rng.uniform(.8,1.12,len(root)),44);a.data.foreach_set('color',(np.array(lin('#120c0a'))[None]*np.r_['1',np.tile(sh[:,None],3),np.ones((len(sh),1))]).astype(np.float32).ravel());usetone(MATS['locks'])
    for k in('locks','fur'):MATS[k].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.22
    # fine strand lines, finer than the mesh: a number that runs across the hair, turned into ripples by the material
    a=ob.data.attributes.new('comb','FLOAT','POINT');a.data.foreach_set('value',np.array(st,np.float32))
    for k,amt in(('locks',.55),('fur',.45)):
        nt=MATS[k].node_tree;at2=nt.nodes.new('ShaderNodeAttribute');at2.attribute_name='comb';si=nt.nodes.new('ShaderNodeMath');si.operation='SINE';nt.links.new(at2.outputs['Fac'],si.inputs[0]);bu=nt.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=amt;bu.inputs['Distance'].default_value=.0012;nt.links.new(si.outputs[0],bu.inputs['Height']);nt.links.new(bu.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
    # eyes on the work: brown, lids slightly down
    white=M('eyew','#e6ded6',.22,coat=.6);iris=M('eyeb','#3a2013',.18,coat=.8);pup=M('eyek','#070505',.12,coat=1);gl=M('glint','#ffffff',.3,emit=1.2);lid=M('skin2','#b06c49',.46,sss=.2)
    def cap(c,r,ax3,a0,a1,mat,ns=16,nr=5,squash=1):
        ax3=V(ax3).normalized();u=ax3.orthogonal().normalized();w=ax3.cross(u);v=[];f=[]
        for i in range(nr+1):
            t=a0+(a1-a0)*i/nr
            for j in range(ns):b=2*math.pi*j/ns;v.append(V(c)+(ax3*math.cos(t)+(u*math.cos(b)+w*math.sin(b))*math.sin(t))*r)
        for i in range(nr):
            for j in range(ns):f.append((i*ns+j,(i+1)*ns+j,(i+1)*ns+(j+1)%ns,i*ns+(j+1)%ns))
        return mesh(v,f,mat)
    for q in(-1,1):
        C=(q*.0445,.0835,.0125);g=(q*.03,1,-.16);cap(C,.0170,g,0.02,1.45,white);cap(C,.0174,g,.02,.47,iris,nr=3);cap(C,.0177,g,.01,.22,pup,nr=2);cap((C[0]+.004,C[1]+.0168,C[2]+.0035),.0014,(0,1,0),.05,3.0,gl,8,4)
        for up,lo,hi in((1,.30,1.75),(-1,-.44,-1.75)):   # lids: a slice of a slightly bigger ball above and below the opening
            v=[];f=[];A=18;B=6
            for i in range(A+1):
                th=-1.32+2.64*i/A;edge=lo*math.cos(th*1.1)**.8 if abs(th)<1.32 else 0
                for j in range(B+1):
                    ph=edge+(hi-edge)*j/B;r=.0186 if j else .0181;v.append((C[0]+math.sin(th)*math.cos(ph)*r*1.10,C[1]+math.cos(th)*math.cos(ph)*r,C[2]+math.sin(ph)*r))
            for i in range(A):
                for j in range(B):f.append((i*(B+1)+j,(i+1)*(B+1)+j,(i+1)*(B+1)+j+1,i*(B+1)+j+1))
            mesh(v,f,lid,solid=.0016)
            if up==1:tube([(C[0]+math.sin(th)*math.cos(e2)*.0205,C[1]+math.cos(th)*math.cos(e2)*.0188,C[2]+math.sin(e2)*.0188) for th in np.linspace(-1.2,1.2,9) for e2 in(lo*math.cos(th*1.1)**.8,)],.0009,M('eyek'))
        E=[]
        for i in range(16):
            a=-2.2+i*4.1/15;E.append(((q*(.113+.008*math.sin(i/15*3.14)),-.018-.017*math.cos(a),-.002+.032*math.sin(a)*(1 if a>0 else .85)),(.0058,.0062,.0062)))
        E+=[((q*.106,-.012,-.004),(.007,.016,.025)),((q*.110,-.004,-.030),(.0065,.0085,.0095)),((q*.111,.002,-.006),(.006,.005,.008))]
        blob(E,.0022,5,lid)
    r=PAR[0];PAR[0]=None;return r
def build(loc,yaw,desk=.75,turn=-.25):
    root=empty(loc,(0,0,yaw));PAR[0]=root
    knit=M('sweat','#1a3a96',.86,bump=.5,scale=420,sheen=.35);rib=M('rib','#193787',.9,bump=.5,scale=500,sheen=.3);jean=M('denim','#1d2b40',.85,bump=.5,scale=380);skin=M('skin2','#b06c49',.46,sss=.2)
    gold=M('gold','#e0a63c',.2,1);sole=M('sole','#d8d5cf',.6);shoe=M('shoe','#17181d',.6,bump=.3,scale=200)
    p=[((0,-.005,.64),(.165,.118,.10)),((0,.005,.76),(.165,.120,.12)),((0,.012,.90),(.180,.122,.13)),((0,.010,1.00),(.178,.108,.09)),((0,-.012,1.082),(.098,.086,.045))]
    for q in(-1,1):
        p+=[((q*.165,.005,1.045),(.070,.066,.062))]+caps((q*.190,.005,1.03),(q*.262,.075,.835),.060,.052)+caps((q*.262,.075,.835),(q*.150,.335,desk+.065),.052,.038,12)
        # creases at the elbow, armpit and waist
        for i in range(5):p.append(((q*(.262-.006*i),.055+.030*i,.86-.016*i),(.047+.004*(i%2),.017,.047+.004*(i%2)),(.7,0,q*.4)))
        for i in range(4):p.append(((q*(.205+.012*i),.015+.01*i,.99-.035*i),(.056+.005*(i%2),.055,.012),(0,q*.35,0)))
    for i in range(5):p.append(((.0,.004+.006*(i%2),.615+.036*i),(.170+.007*(i%2),.123+.007*(i%2),.013),(.10*(-1)**i,.08*(-1)**i,0)))
    o=blob(p,.0075,7,knit);t=bpy.data.textures.new('w','CLOUDS');t.noise_scale=.085;d=o.modifiers.new('d','DISPLACE');d.texture=t;d.strength=.010;d.mid_level=.5
    tube([(math.cos(a)*.086,math.sin(a)*.080-.002,1.098-.020*math.sin(a)) for a in np.linspace(0,2*math.pi,14,endpoint=False)],0.0105,rib,cyc=True)
    tube([(math.cos(a)*(.098-.012*max(0,math.sin(a))),math.sin(a)*.098+.004+.018*max(0,math.sin(a)),1.100-.055*max(0,math.sin(a))**1.0+.010*max(0,-math.sin(a))) for a in np.linspace(0,2*math.pi,16,endpoint=False)],.0045,gold,cyc=True)
    for q in(-1,1):
        cyl((q*.158,.318,desk+.066),(q*.141,.356,desk+.058),.039,rib,.036,bevel=.008)
        w=V((q*.140,.365,desk+.052));H=caps(w,w+V((-q*.012,.055,.0)),.026,.030)+[((w+V((-q*.016,.070,.0))),(.038,.034,.018))]
        for i,(dx,l) in enumerate(((-.030,.050),(-.010,.060),(.010,.057),(.029,.044))):
            a=w+V((-q*.018+dx,.092,.004));k=a+V((dx*.12,l*.55,.008));H+=caps(a,k,.0098,.0092,6)+caps(k,k+V((0,l*.42,-.021)),.0092,.0078,6)
        a=w+V((-q*.040,.050,-.004));H+=caps(a,a+V((-q*.022,.034,-.004)),.0115,.0098,6)+caps(a+V((-q*.022,.034,-.004)),a+V((-q*.024,.060,-.010)),.0098,.0084,5);blob(H,.0032,5,skin)
        if q==1:tube([w+V((math.cos(a)*.0295,-.004,math.sin(a)*.0285)) for a in np.linspace(0,2*math.pi,10,endpoint=False)],.004,gold,cyc=True)
        L=caps((q*.085,.0,.575),(q*.135,.42,.545),.088,.066,12)+caps((q*.135,.42,.545),(q*.140,.40,.13),.064,.054,12)+[((q*.135,.445,.545),(.064,.055,.062))]
        for i in range(4):L.append(((q*.139,.40,.13+.028*i),(.057+.006*(i%2),.057+.006*(i%2),.012)))
        L.append(((0,-.01,.57),(.150,.110,.075)));j=blob(L,.0085,5,jean);d=j.modifiers.new('d','DISPLACE');d.texture=t;d.strength=.012
        blob([((q*.142,.42,.070),(.044,.075,.045)),((q*.145,.505,.052),(.047,.065,.034)),((q*.141,.385,.10),(.045,.045,.05))],.006,4,shoe);blob([((q*.142,.40,.016),(.050,.070,.016)),((q*.146,.50,.016),(.052,.082,.016))],.006,3,sole)
    head((0,.040,1.262),(-.10,0,turn),root,1.13);PAR[0]=None;return root
def chair(loc,yaw):
    root=empty(loc,(0,0,yaw));PAR[0]=root;lea=M('leather','#121118',.42,bump=.25,scale=300,coat=.15);acc=M('accent','#2a1552',.42,bump=.25,scale=300);met=M('chairmetal','#1c1c22',.35,.8);
    def pad(c,s,m,rot=(0,0,0),b=.03):
        o=box(c,s,m,rot,bevel=b,seg=6);return o
    pad((0,.02,.475),(.40,.50,.085),lea,b=.035)
    for q in(-1,1):pad((q*.225,.02,.500),(.085,.44,.105),acc,(0,-q*.28,0),.035)
    # high racing back: shoulder wings, a waist, a head section with a pillow
    g=empty((0,-.205,.50),(.05,0,0),1,root);PAR[0]=g
    extr([(-.17,.02),(.17,.02),(.17,.42),(.15,.62),(.125,.80),(.105,.93),(-.105,.93),(-.125,.80),(-.15,.62),(-.17,.42)],-.055,.026,lea,bevel=.026,seg=5)
    for q in(-1,1):extr([(q*.160,.05),(q*.225,.10),(q*.270,.36),(q*.268,.54),(q*.205,.66),(q*.178,.78),(q*.168,.90),(q*.110,.965),(q*.098,.92),(q*.120,.80),(q*.142,.62),(q*.162,.42)],-.060,.062,acc,bevel=.022,seg=5)
    extr([(-.10,.925),(.10,.925),(.112,.968),(-.112,.968)],-.058,.045,acc,bevel=.018,seg=5)
    for z in(.14,.24,.34,.44,.54):box((0,.027,z),(.29,.005,.005),acc,bevel=.001)
    box((0,.052,.80),(.215,.062,.115),lea,bevel=.028,seg=6);box((0,.050,.17),(.27,.055,.14),lea,bevel=.026,seg=6)
    extr([(-.12,.12),(.12,.12),(.135,.55),(.10,.86),(-.10,.86),(-.135,.55)],-.072,-.055,M('back','#17141f',.5),bevel=.008)
    for q in(-1,1):tube([(q*.075,-.078,.18),(q*.085,-.078,.55),(q*.060,-.078,.82)],.004,acc)
    PAR[0]=root
    for q in(-1,1):
        tube([(q*.20,-.02,.43),(q*.285,-.02,.46),(q*.29,-.02,.64)],.016,met);pad((q*.29,.03,.660),(.075,.25,.030),lea,b=.012)
    cyl((0,0,.43),(0,0,.22),.028,met);cyl((0,0,.24),(0,0,.09),.040,lea)
    for i in range(5):
        a=i*2*math.pi/5+.3;c=V((math.cos(a),math.sin(a),0));cyl(V((0,0,.105)),c*.29+V((0,0,.075)),.024,met,.016);
        for k in(-1,1):o=cyl(c*.30+V((-c.y,c.x,0))*k*.008+V((0,0,.030)),c*.30+V((-c.y,c.x,0))*k*.028+V((0,0,.030)),.030,M('caster','#0d0d10',.5))
    PAR[0]=None
