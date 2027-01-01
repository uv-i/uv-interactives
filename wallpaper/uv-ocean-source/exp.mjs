// Writes the site's own models to m/*.bin for uv.py. Run from this folder after a model changes: node exp.mjs
// why a temp copy of src/dive: some builders are private there, and the site should not export them just for this.
import {registerHooks} from 'node:module';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';
const ROOT=path.resolve(import.meta.dirname,'../..'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'uv-exp-'));
fs.writeFileSync(path.join(TMP,'package.json'),'{"type":"module"}');
for(const f of fs.readdirSync(path.join(ROOT,'src/dive')).filter(f=>f.endsWith('.ts')))fs.writeFileSync(path.join(TMP,f),fs.readFileSync(path.join(ROOT,'src/dive',f),'utf8').replace(/^function/gm,'export function'));
const T=pathToFileURL(path.join(ROOT,'node_modules/three/build/three.module.js')).href,at=f=>import(pathToFileURL(path.join(TMP,f+'.ts')).href);
registerHooks({resolve(s,c,n){if(s==='three')return{url:T,shortCircuit:true};if(s.startsWith('./')&&!/\.(ts|mjs|js)$/.test(s))s+='.ts';return n(s,c)}});
const W=await at('world'),G=await at('giants'),B=await at('submarine'),F=await at('fish'),C=await at('coral'),K=await at('kit'),Sm=await at('sim');
const run=g=>{if(!g.next)return g;let r;do r=g.next();while(!r.done);return r.value};
const save=(name,g)=>{const a=k=>g.getAttribute(k);const n=a('position').count,ix=g.index?Array.from(g.index.array):[...Array(n).keys()],ax=a('aAux'),keep=[];for(let i=0;i<ix.length;i+=3)if(!ax||ax.getX(ix[i])>-.5)keep.push(ix[i],ix[i+1],ix[i+2]);
 const gl=new Float32Array(n);if(ax)for(let i=0;i<n;i++)gl[i]=Math.max(0,Math.min(1,ax.getY(i)));const col=new Float32Array(n*3).fill(.6);if(a('color'))for(let i=0;i<n;i++){col[i*3]=a('color').getX(i);col[i*3+1]=a('color').getY(i);col[i*3+2]=a('color').getZ(i)}
 const cen=new Float32Array(n*3);if(a('aCenter'))for(let i=0;i<n;i++)for(let k=0;k<3;k++)cen[i*3+k]=a('aCenter').getComponent(i,k);
 const P=new Float32Array(n*3);for(let i=0;i<n*3;i++)P[i]=a('position').getComponent(Math.floor(i/3),i%3);
 const h=Buffer.alloc(8);h.writeUInt32LE(n,0);h.writeUInt32LE(keep.length,4);fs.writeFileSync('m/'+name+'.bin',Buffer.concat([h,...[P,col,gl,cen].map(x=>Buffer.from(x.buffer)),Buffer.from(new Uint32Array(keep).buffer)]));
 const lo=[9,9,9],hi=[-9,-9,-9];for(const i of keep)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],P[i*3+k]);hi[k]=Math.max(hi[k],P[i*3+k])}console.log(name,n,lo.map(x=>x.toFixed(2)).join(),hi.map(x=>x.toFixed(2)).join())};
const t=(n,f)=>{try{const g=run(f());g.getAttribute?save(n,g):Object.entries(g).forEach(([k,v])=>save(n+'_'+k,v))}catch(e){console.log('FAIL',n,e.message)}};
t('sub',B.buildSub);t('glass',B.buildGlass);t('arm',B.buildArm);t('jaw',B.buildJaw);t('drill',B.buildDrill);t('screw',W.buildScrew);
t('whale',G.buildWhale);t('shark',G.buildShark);t('hammer',G.buildHammerhead);t('turtle',G.buildTurtle);
t('golden',F.buildGolden);t('sweet',F.buildSweetlips);t('banner',F.buildBanner);t('spot',F.buildSpotJelly);t('bell',F.buildBellJelly);
t('boat',W.buildBoat);t('gull',W.buildGull);t('crate',W.buildCrate);t('bottle',W.buildBottle);
const kit=f=>()=>{const k=new K.Kit();const r=f(k);if(r?.next)run(r);return k.build()};
t('island',kit(W.island));t('cabinet',kit(W.cabinet));
for(const c in C.CORALS)for(const s of [3,8])t(`coral_${c}_${s}`,kit(k=>k.prop([0,0,0],()=>C.CORALS[c].grow(k,Sm.rng(s)))));
console.log('LH',Sm.LIGHTHOUSE,Sm.HOUSE,Sm.CABINET,B.SHOULDER,B.WRIST,JSON.stringify(B.SCREWS),B.LAMP_AT,B.EYE);
fs.rmSync(TMP,{recursive:true});process.exit(0); // calm.ts keeps a MessageChannel open
