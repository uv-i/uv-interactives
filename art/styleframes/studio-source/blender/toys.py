from lib import *
pi=math.pi
def blob(parts,mat,vox=.004,smooth=10):
    """several balls melted into one skin"""
    bm=bmesh.new()
    for c,r in parts:
        r=r if hasattr(r,'__len__') else (r,)*3
        bmesh.ops.create_uvsphere(bm,u_segments=40,v_segments=24,radius=1,matrix=Matrix.Translation(c)@Matrix.Diagonal((*r,1)))
    me=bpy.data.meshes.new('b');bm.to_mesh(me);bm.free();o=link(bpy.data.objects.new('b',me),mat)
    d=o.modifiers.new('r','REMESH');d.mode='VOXEL';d.voxel_size=vox;d.use_smooth_shade=True;d=o.modifiers.new('s','SMOOTH');d.iterations=smooth;d.factor=.5;return o
# everything stands on z=0 and faces local -y
def egg(loc,yaw,s=1):
    e=empty(loc,(0,0,yaw),s);PAR[0]=e;H=.262;N=40
    R=lambda z:.098*math.sqrt(max(0,1-((z/H-.44)/(.56 if z/H>.44 else .44))**2))
    shell=M('shell','#d9b880',.42,coat=.35,bump=.12,scale=60)
    lathe([(max(.0006,R(H*(1-math.cos(pi*i/N))/2)),H*(1-math.cos(pi*i/N))/2+.022) for i in range(N+1)],shell,axis='z',n=96)
    on=lambda a,z,d=0:V((math.sin(a)*(R(z)+d),-math.cos(a)*(R(z)+d),z+.022))
    glow=M('yolk','#ff8a14',.4,emit=4);edge=M('crackedge','#7a4a26',.7)
    z=[.150,.182,.140,.176,.132,.186,.146,.172,.138];p=[on(-1.0+i*.25,q,.0005) for i,q in enumerate(z)]
    tube(p,.0066,edge,'POLY');tube([v*1.0+V((v.x,v.y,0))*.030 for v in p],.0036,glow,'POLY')
    for a,b in((2,(-.52,.100)),(5,(.30,.222)),(6,(.46,.108))):
        t=[p[a],(p[a]+on(*b))/2+V((.006,0,.004)),on(*b,.0005)];tube(t,.0032,edge,'POLY');tube([v+V((v.x,v.y,0))*.020 for v in t[:2]],.0016,glow,'POLY')
    for a,q,r,c in((-.55,.215,.016,'#e8674f'),(.62,.205,.012,'#7a5cf0'),(.72,.070,.018,'#f0a62c'),(-.62,.060,.014,'#7a5cf0'),(.05,.075,.012,'#e8674f'),(.12,.235,.010,'#f0a62c')):
        n=(on(a,q,.01)-on(a,q)).normalized();o=ell(on(a,q,-.0016),(r,r*1.15,.0032),M('spot'+c,c,.45,coat=.3));o.rotation_euler=n.to_track_quat('Z','Y').to_euler()
    w=M('stand','#5a3722',.45);lathe([(.001,0),(.078,0),(.082,.006),(.080,.020),(.066,.030),(.060,.034),(.050,.026),(.001,.026)],w,axis='z',n=64);PAR[0]=None
def elephant(loc,yaw,s=1):
    """the MergeVerse one: round, sky blue, two tusks"""
    e=empty(loc,(0,0,yaw),s);PAR[0]=e
    blue=M('eleph','#2b83e6',.48,coat=.25,sheen=.3);pale=M('elephpale','#7fbdf5',.5,coat=.2);c=V((0,0,.135))
    trunk=[((0,-.112-.018*math.sin(t*2.6),.140-.112*t),.0235-.0065*t) for t in np.linspace(0,1,12)]+[((0,-.128-.010*i,.026-.001*i),.0165) for i in range(3)]
    blob([(c,(.125,.112,.115))]+trunk,blue,.0036,8)
    for q in(-1,1):
        ell((q*.128,.012,.182),(.050,.016,.062),blue,(0,q*.30,q*.35));ell((q*.131,.001,.182),(.036,.010,.047),pale,(0,q*.30,q*.35))
        ell((q*.056,-.058,.022),(.040,.046,.024),pale);ell((q*.046,-.094,.176),(.0185,.0085,.0235),M('eye','#0b1026',.06,coat=1),(-.35,0,q*.42))
        ell((q*.046-.006,-.1035,.186),(.0062,.003,.0070),M('glint','#ffffff',.3,emit=1.2));ell((q*.046+.006,-.1025,.168),.0030,M('glint','#ffffff',.3))
        ell((q*.082,-.080,.146),(.013,.004,.009),M('blush','#ff8fa8',.6),(0,0,q*.75))
        cyl((q*.040,-.104,.124),(q*.047,-.134,.084),.0105,M('tusk','#fff5e6',.3,coat=.5),.0022,bevel=0)
    PAR[0]=None
def handheld(loc,yaw,screen,s=1):
    e=empty(loc,(0,0,yaw),s);PAR[0]=e;box((0,.015,.012),(.26,.080,.024),M('plinth','#17132a',.35),bevel=.006);g=empty((0,.006,.022),(-.16,0,0),1,e);PAR[0]=g
    w,h,r=.185,.178,.046;c=[]
    for x,z,a in((w-r,r,-pi/2),(w-r,h-r,0),(-w+r,h-r,pi/2),(-w+r,r,pi)):c+=[(x+math.cos(a+i*pi/20)*r,z+math.sin(a+i*pi/20)*r) for i in range(11)]
    body=M('cream','#f3e8d4',.42,coat=.3);extr(c,0,.034,body,bevel=.010,seg=5);k=M('bez','#120f22',.12,coat=1);box((0,-.001,.092),(.212,.006,.136),k,bevel=.008);screen((0,-.0052,.092),.192,.114)
    v=M('vio','#5b34d6',.4,coat=.3);box((-.146,-.004,.112),(.046,.014,.015),v,bevel=.003);box((-.146,-.004,.112),(.015,.014,.046),v,bevel=.003);cyl((-.146,0,.052),(-.146,-.012,.052),.016,v);cyl((-.146,-.010,.052),(-.146,-.017,.052),.0125,k)
    for x,z,q in((.136,.104,'#ff6b57'),(.160,.126,'#ffab2e')):cyl((x,0,z),(x,-.010,z),.0135,M('btn'+q,q,.35,coat=.5),bevel=.003)
    for i in range(4):cyl((.138+i*.0085,.001,.050-i*.004),(.138+i*.0085,-.0008,.050-i*.004),.0024,k,n=12,bevel=0)
    for q in(-1,1):box((q*.128,.017,.180),(.074,.024,.012),v,bevel=.005)
    PAR[0]=None
