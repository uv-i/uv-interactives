"""step 3: one picture + one small file. Layout of room.bin (gzip): JSON header length u32, header, then the arrays."""
import pickle,json,gzip,sys,numpy as np
from PIL import Image,ImageChops
O=sys.argv[1];sz=int(sys.argv[2]) if len(sys.argv)>2 else 2048
c=Image.open('../bake/light.png').convert('RGB');ao=Image.open('../bake/ao.png').convert('L').point(lambda v:int(255*(1-.62*(1-v/255)**1.15)))
lum=c.convert('L').point(lambda v:0 if v<150 else min(255,(v-150)*4));ao=ImageChops.lighter(ao,lum);c=ImageChops.multiply(c,Image.merge('RGB',(ao,)*3))
# why: the gaps between pieces take their neighbours' colour, or the smaller mip levels draw dark seams along every edge
a=np.load('../bake/light.npy')[::-1,:,3]>.5;x=np.asarray(c,np.float32)
def fill(x,a):
    if len(x)<=2 or a.all():return x
    w=a.reshape(len(a)//2,2,-1,2);n=w.sum((1,3));y=(x*a[...,None]).reshape(len(a)//2,2,-1,2,3).sum((1,3))/np.maximum(n,1)[...,None]
    up=fill(y,n>0).repeat(2,0).repeat(2,1);return np.where(a[...,None],x,up)
c=Image.fromarray(fill(x,a).clip(0,255).astype(np.uint8))
c.resize((sz,sz),Image.LANCZOS).save(O+'/room.webp',quality=80,method=6)
g=pickle.load(open('../bake/geo.pkl','rb'));v,i,uv=g['v'],g['i'].reshape(-1),g['uv']
# one vertex per position+uv pair, on a 16-bit grid
lo,hi=v.min(0),v.max(0);P=np.round((v[i]-lo)/(hi-lo).max()*65535).astype(np.uint16);Q=np.round(np.clip(uv,0,1)*65535).astype(np.uint16)
A=np.concatenate([P,Q],1);u,inv=np.unique(A,axis=0,return_inverse=True);T=inv.reshape(-1,3)
T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
# order the vertices as the triangles meet them: neighbours differ little, so the differences zip well
_,first=np.unique(T.reshape(-1),return_index=True);order=T.reshape(-1)[np.sort(first)];re=np.empty(len(u),np.int64);re[order]=np.arange(len(order));T=re[T];u=u[order]
d=np.diff(u.astype(np.int32),axis=0,prepend=0).astype(np.uint16);t=np.diff(T.reshape(-1),prepend=0).astype(np.int32)
pic=[dict(name=n,v=[[round(float(x),4) for x in p] for p in q]) for n,q in g['pic']]
h=json.dumps(dict(n=len(u),t=len(T),lo=[round(float(x),5) for x in lo],size=round(float((hi-lo).max()),5),pic=pic),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4)
z=lambda a:a.T.copy().astype('<u2').tobytes()
body=np.uint32(len(h)).tobytes()+h+((t<<1)^(t>>31)).astype('<u4').tobytes()+z(d)
open(O+'/room.bin','wb').write(gzip.compress(body,9,mtime=0));import os
print(len(u),'verts',len(T),'tris',os.path.getsize(O+'/room.bin'),os.path.getsize(O+'/room.webp'))
