import sys;D=sys.argv[-1];sys.path.insert(0,D);from lib import *;import man,toys
A=dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:-1])
f=lambda k,d:float(A.get(k,d))
clear();setup(int(f('spp',64)),'#5a3fae',.5);pi=math.pi
def img(name,path,emit=0,rough=.4,alpha=False,tint=1):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(D+'/'+path);t.extension='EXTEND';b=n['Principled BSDF']
    if emit:
        b.inputs['Base Color'].default_value=(.004,.004,.006,1);l.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=emit;b.inputs['Roughness'].default_value=rough
    else:l.new(t.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough
    if alpha:
        n.clear();t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(D+'/'+path);t.extension='CLIP';o=n.new('ShaderNodeOutputMaterial');mx=n.new('ShaderNodeMixShader');e=n.new('ShaderNodeEmission');tr=n.new('ShaderNodeBsdfTransparent');e.inputs[1].default_value=emit
        l.new(t.outputs[0],e.inputs[0]);l.new(t.outputs[1],mx.inputs[0]);l.new(tr.outputs[0],mx.inputs[1]);l.new(e.outputs[0],mx.inputs[2]);l.new(mx.outputs[0],o.inputs[0])
    return m
def quad(w,h,mat,loc,rot):
    """upright picture: width along local x, height along z, facing local -y"""
    me=bpy.data.meshes.new('q');me.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)]);u=me.uv_layers.new()
    for i,c in enumerate(((0,0),(1,0),(1,1),(0,1))):u.data[i].uv=c
    o=link(bpy.data.objects.new('q',me),mat);o.location=loc;o.rotation_euler=rot;return o
def wood(name,a,b,axis,plank=0,rough=.42,sc=1):
    m=M(name,a,rough);n=m.node_tree.nodes;l=m.node_tree.links;t=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');s=[9*sc]*3;s[axis]=.7*sc;mp.inputs['Scale'].default_value=s;x=n.new('ShaderNodeTexNoise');x.inputs['Detail'].default_value=9;x.inputs['Roughness'].default_value=.62;x.inputs['Distortion'].default_value=.5;x.inputs['Scale'].default_value=2.4
    l.new(t.outputs['Object'],mp.inputs[0]);l.new(mp.outputs[0],x.inputs['Vector']);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.32;r.color_ramp.elements[1].position=.70;r.color_ramp.elements[0].color=lin(b);r.color_ramp.elements[1].color=lin(a);l.new(x.outputs[0],r.inputs[0]);l.new(r.outputs[0],n['Principled BSDF'].inputs['Base Color'])
    u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=.25;u.inputs['Distance'].default_value=.001;l.new(x.outputs[0],u.inputs['Height']);l.new(u.outputs[0],n['Principled BSDF'].inputs['Normal']);return m
def strip(a,b,col,power,r=.006):cyl(a,b,r,M('led'+col,col,.4,emit=power),n=12,bevel=0)
X0,X1,Y0,Y1,H=-1.98,1.80,-1.2,1.95,2.34
wall=M('wall','#523a98',.85,bump=.35,scale=26);cut=M('cut','#9a78e8',.6);floorw=[wood('fl%d'%i,c,d,1,rough=.52) for i,(c,d) in enumerate((('#4a3126','#2a1a14'),('#553a2c','#30201a'),('#3f2a21','#241612')))]
walnut=wood('walnut','#7a4c2e','#41251',0,.42) if 0 else wood('walnut','#75482b','#3c2214',0);slat=wood('slat','#6a4128','#38200f',2,rough=.5);blk=M('steel','#131318',.38,.7,noise=.08);dark=M('dark','#17152a',.6)
px,py,pw=f('px',.36),f('py',.86),f('pw',-.12)
# floor boards on a thin dark slab
rng=np.random.default_rng(2);w=.150;n=int((X1-X0)/w)+1
for i in range(n):
    x=X0+w*i;a=Y0-rng.uniform(0,1.1)
    while a<Y1:
        b=a+1.3;u,v=max(a,Y0),min(b,Y1);x2=min(x+w,X1)
        if v-u>.02 and x2-x>.02:box(((x+x2)/2,(u+v)/2,-.012),(x2-x-.0035,v-u-.0035,.024),floorw[rng.integers(3)],bevel=.0022,seg=2)
        a=b
box(((X0+X1)/2,(Y0+Y1)/2,-.115),(X1-X0,Y1-Y0,.18),M('slab','#2c1752',.55),bevel=.012);T=.09
box((X0-T/2,(Y0+Y1+T)/2,H/2-.10),(T,Y1-Y0+T,H+.21),wall,bevel=.004);box(((X0+X1)/2,Y1+T/2,H/2-.10),(X1-X0,T,H+.21),wall,bevel=.004)
box((X0-T/2,(Y0+Y1+T)/2,H+.012),(T,Y1-Y0+T,.014),cut,bevel=.002);box(((X0+X1)/2,Y1+T/2,H+.012),(X1-X0,T,.014),cut,bevel=.002)
box((X0+.008,(Y0+Y1)/2,.045),(.016,Y1-Y0,.09),dark,bevel=.003);box(((X0+X1)/2,Y1-.008,.045),(X1-X0,.016,.09),dark,bevel=.003)
# timber slats behind the desk
SX=.10
box(((X0+SX)/2,Y1-.006,H/2+.05),(SX-X0,.012,H-.10),M('felt','#0f0d1c',.95),bevel=.001)
for i in range(35):box((X0+.045+i*.0595,Y1-.030,H/2+.05),(.034,.040,H-.10),slat,bevel=.003,seg=2)
strip((SX+.015,Y1-.03,.10),(SX+.015,Y1-.03,H-.02),'#8a2cff',5)
# L desk
DZ=.75;DX0,DX1=-1.955,1.45
box(((DX0+DX1)/2,1.60,DZ-.018),(DX1-DX0,.64,.036),walnut,bevel=.005);box((-1.655,.335,DZ-.018),(.60,1.885,.036),walnut,bevel=.005)
extr([(-1.36,1.285),(-1.36,.40),(-.47,1.285)],DZ-.036,DZ,walnut,'xy',bevel=.004)
for x,y in((1.38,1.34),(1.38,1.87),(-1.90,-.55),(-1.41,-.55),(-1.90,1.87)):box((x,y,(DZ-.036)/2),(.045,.045,DZ-.036),blk,bevel=.004)
box(((DX0+DX1)/2,1.87,DZ-.07),(DX1-DX0-.1,.03,.06),blk);strip((DX0+.04,1.905,DZ+.012),(DX1-.02,1.905,DZ+.012),'#8a2cff',5);strip((-1.945,-.58,DZ+.012),(-1.945,1.88,DZ+.012),'#8a2cff',5)
# big monitor (second screen)
mx,my,yaw=f('mx',-1.03),f('my',1.06),f('yaw',.70);mon=empty((mx,my,0),(0,0,yaw));PAR[0]=mon;MW,MH,MZ=1.98,.90,1.38
box((0,.018,MZ),(MW,.030,MH),blk,bevel=.010);quad(MW-.022,MH-.026,img('ui','ui.png',1.25,.18),(0,.0015,MZ+.002),(0,0,0));box((0,.055,MZ-.05),(.30,.05,.26),blk,bevel=.02);box((0,.085,.93),(.07,.035,.36),blk,bevel=.008);box((0,.06,DZ+.007),(.34,.23,.014),blk,bevel=.006)
PAR[0]=None
# the world coming out of it: always square on to the camera
cy,ce=f('yaw',.70),f('el',.33);CH=f('ch',1.62);cp=V((mx-.77*.16,my-.64*.16,f('cz',1.42)))+V((.64,-.77,0))*.24
from bpy_extras.object_utils import world_to_camera_view as W2
q=quad(CH*1500/2050,CH,img('cube','cube2.png',1.0,alpha=True),cp,(-ce,0,cy));q.visible_shadow=False;q.visible_camera=False
# laptop on its riser (main screen)
CODE=img('code','code.png',1.15,1);CODE.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
lp=empty((f('lx',.42),1.57,DZ),(0,0,f('lyaw',.36)),1.30);PAR[0]=lp;box((0,.02,.105),(.46,.27,.014),walnut,bevel=.004)
for x in(-.21,.21):box((x,.02,.05),(.014,.25,.10),blk,bevel=.003)
alu=M('lap','#3b3c46',.32,.85);box((0,.0,.120),(.385,.262,.016),alu,bevel=.006);kb=M('keys','#101016',.55);ke=M('keyglow','#7a2cff',.5,emit=.8)
for r in range(5):
    for c in range(13):box((-.165+c*.0275,.075-r*.024,.1295),(.0225,.0195,.004),ke if (r*5+c*3)%4==0 else kb,bevel=.0015,seg=1)
box((0,-.085,.1285),(.11,.070,.0015),kb,bevel=.001);g=empty((0,.128,.128),(-.24,0,0),1,lp);PAR[0]=g;box((0,.006,.135),(.385,.010,.262),alu,bevel=.005);quad(.368,.236,CODE,(0,-.0002,.137),(0,0,0));PAR[0]=None
# keyboard and mouse where the hands are
k=empty((px+math.sin(-pw)*.47,py+math.cos(pw)*.47,DZ),(0,0,pw));PAR[0]=k;box((0,0,.012),(.40,.135,.020),blk,bevel=.006)
for r in range(5):
    for c in range(14):box((-.178+c*.0274,.047-r*.0235,.026),(.0225,.0190,.009),ke if (c+r*2)%5==0 else kb,bevel=.002,seg=2)
PAR[0]=None
def lamp(x,y):
    cyl((x,y,DZ),(x,y,DZ+.018),.075,blk);tube([(x,y,DZ+.02),(x-.03,y+.04,DZ+.26),(x+.02,y+.02,DZ+.44)],.008,blk,'POLY');h=empty((x+.05,y-.01,DZ+.43),(0,.55,0));PAR[0]=h;lathe([(.022,.05),(.030,.045),(.075,-.045),(.072,-.045),(.028,.040)],M('shade2','#c98a2c',.35,.7),axis='z',n=48);ell((0,0,-.015),.026,M('bulb','#ffc98a',.4,emit=22));PAR[0]=None
    d=bpy.data.lights.new('l','SPOT');d.energy=14;d.color=lin('#ffb870')[:3];d.spot_size=2.0;d.shadow_soft_size=.05;o=bpy.data.objects.new('l',d);S.collection.objects.link(o);o.location=(x+.06,y-.01,DZ+.39)
lamp(-1.76,-.40)
# mug, notebook, plant
lathe([(.001,0),(.036,0),(.040,.01),(.040,.092),(.036,.092),(.035,.012),(.001,.012)],M('mug','#ece6da',.35,coat=.4),(.86,1.46,DZ),axis='z',n=48);box((-1.60,-.05,DZ+.008),(.19,.26,.016),M('note','#1b1730',.5),(0,0,.25),bevel=.004)
# pictures of the real games: plain emission, so no lamp can shine on them and the colours are exact
def poster(w,h,path,x,z):
    e=empty((x,Y1-.016,z));PAR[0]=e;box((0,0,0),(w+.05,.030,h+.05),blk,bevel=.004)
    m=img(path,path,.92,1);m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0,0,0,1);quad(w,h,m,(0,-.0165,0),(0,0,0));PAR[0]=None
poster(.96,.54,'youtube-tycoon.png',.68,1.72)
e=empty((1.50,Y1-.02,1.72));PAR[0]=e;box((0,0,0),(.46,.030,.64),M('board','#0d0b16',1),bevel=.006);MATS['board'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0;quad(.33,.33*220/138,img('logo','logo.png',.95,alpha=True),(0,-.02,0),(0,0,0));PAR[0]=None
# the shelf of games on the left wall
SZ,SA,SB=f('sz',1.52),-1.13,.20
box((X0+.145,(SA+SB)/2,SZ-.016),(.29,SB-SA,.032),walnut,bevel=.004);strip((X0+.02,SA+.03,SZ-.036),(X0+.02,SB-.03,SZ-.036),'#ffb060',5)
sc=lambda c,w,h:quad(w,h,img('hand','screen.png',1.1,.15),c,(0,0,0))
toys.egg((X0+.155,-.95,SZ),.85,1.08);toys.elephant((X0+.165,-.50,SZ),.80,1.12);toys.handheld((X0+.130,.0,SZ),1.0,sc,.92)
# helmet on the desk's left wing
def helmet(loc,yaw,s=1):
    e=empty(loc,(0,0,yaw),s);PAR[0]=e
    P=[(.092,-.115),(.112,-.105),(.128,-.06),(.134,0),(.128,.05),(.108,.095),(.075,.125),(.038,.141),(.001,.146)];m=img('hel','helmet.png',0,.16);m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=1
    o=lathe(P,m,axis='z',n=96,sub=1);o.scale=(1.16,.96,1)
    for u in o.data.uv_layers[0].data:u.uv.x=(u.uv.x+.5)%1.0001
    # visor hugs the shell
    r=[]
    for i in range(9):
        z=-.030+i*.0125;R=float(np.interp(z,[p[1] for p in P],[p[0] for p in P]))+.0045;r.append([(math.cos(a)*R*1.17,math.sin(a)*R*.975,z) for a in np.linspace(-1.12,1.12,25)])
    loft(r,M('visor','#0a0a10',.04,.3,coat=1),closed=False,cap=False,solid=.003)
    for q in(-1,1):cyl((.055,q*.119,.018),(.055,q*.135,.018),.017,blk)
    PAR[0]=None
helmet((1.10,1.60,DZ+.118),-1.15,1.08)
# you, your chair, your bike
man.chair((px-.02,py-.03,0),pw+.02);man.build((px,py,0),pw,DZ+.012,f('turn',-.05))
font=None
# light: warm key from the front, screen glow, violet fill
KY=f('key',470)
area((3.4,-3.2,3.4),(-.6,.5,.7),1.4,KY,'#ffe6cc');area((-1.0,-3.8,2.6),(-.4,.3,.7),1.8,f('fill',150),'#c8a8ff')
area((mx+.45,my-.52,1.30),(px+.1,py+.2,1.1),.9,26,'#a8dcff',.5);area((.1,.3,2.3),(.1,.3,0),2.2,80,'#e4d6ff')
area((px+1.1,py-1.5,1.7),(px,py,1.2),.6,45,'#ffe0c6');area((-1.25,-.9,2.25),(X0+.12,-.25,SZ+.1),.35,2.5,'#ffe2bd')
area((px-.55,py-.55,1.12),(px-.02,py,1.27),.35,7,'#dfe6ff')
cam=camera((f('tx',-.04),f('ty',.33),f('tz',.88)),cy,ce,f('dist',13),f('fov',20),int(f('w',1200)),int(f('h',1000)))
S.view_settings.view_transform='Khronos PBR Neutral';S.view_settings.look='None';S.view_settings.exposure=f('ev',.22)
bpy.context.view_layer.update();import json
P=[W2(S,cam,q.matrix_world@v.co) for v in q.data.vertices];json.dump([[a.x,1-a.y] for a in P],open(D+'/'+A.get('out','room')+'.json','w'))
if 'ao' in A:
    # occlusion = a plain white scene under an even white sky, one bounce of nothing
    m=bpy.data.materials.new('ao');m.use_nodes=True;n=m.node_tree.nodes;n.clear();o=n.new('ShaderNodeOutputMaterial');e=n.new('ShaderNodeBsdfDiffuse');e.inputs[0].default_value=(1,1,1,1);m.node_tree.links.new(e.outputs[0],o.inputs[0])
    for x in list(bpy.data.objects):
        if x.type in('LIGHT','CURVES'):bpy.data.objects.remove(x)
    bpy.context.view_layer.material_override=m;b=S.world.node_tree.nodes['Background'];b.inputs[0].default_value=(1,1,1,1);b.inputs[1].default_value=1
    bpy.data.objects.remove(q);S.cycles.max_bounces=0;S.cycles.diffuse_bounces=0;S.view_settings.view_transform='Raw';S.cycles.samples=32;shot(D+'/'+A.get('out','room')+'_ao.png')
else:shot(D+'/'+A.get('out','room')+'.png')
