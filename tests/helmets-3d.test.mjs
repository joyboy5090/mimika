import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {headRotationBasis,trackedHelmetFit} from '../dist/head-pose.mjs';

const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const yaw=angle=>{const c=Math.cos(angle),s=Math.sin(angle);return[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,-50,1];};
test('3D tracking reads full yaw and mirrors it without clipping at 2D expression limits',()=>{
  for(const angle of [-1.4,-.75,0,.75,1.4])for(const mirror of [false,true]){
    const basis=headRotationBasis(null,{matrix:yaw(angle),mirror});
    assert.ok(Math.abs(Math.atan2(basis[6],basis[8])-(mirror?-angle:angle))<1e-8);
    const columns=[basis.slice(0,3),basis.slice(3,6),basis.slice(6,9)];
    for(const col of columns)assert.ok(Math.abs(dot(col,col)-1)<1e-8);
    assert.ok(Math.abs(dot(columns[0],columns[1]))<1e-8);
  }
});
test('pose matrices accept row-major sources and discard camera translation and scale',()=>{
  const matrix=yaw(.9);for(const i of [0,1,2,4,5,6,8,9,10])matrix[i]*=2;
  const transposed=matrix.map((_,i)=>matrix[(i%4)*4+Math.floor(i/4)]);
  assert.deepEqual(headRotationBasis(null,{matrix,mirror:false}),headRotationBasis(null,{matrix:transposed,mirror:false}));
});
test('landmark fallback and depth-aware fitting work when optional matrices are missing',()=>{
  const p=Array.from({length:478},()=>({x:.5,y:.5,z:0}));
  p[33]={x:.35,y:.4,z:0};p[133]={x:.43,y:.4,z:0};p[263]={x:.65,y:.4,z:0};p[362]={x:.57,y:.4,z:0};p[10]={x:.5,y:.2,z:.04};p[152]={x:.5,y:.8,z:.04};
  const basis=headRotationBasis(p,{mirror:false});assert.deepEqual(basis,[1,0,0,0,1,0,0,0,1]);
  const fit=trackedHelmetFit(p,p=>({x:p.x*800,y:p.y*600}));assert.equal(fit.x,400);assert.equal(fit.y,240);assert.ok(Math.abs(fit.scale-360/1.9)<1e-8);
  assert.equal(headRotationBasis(null),null);assert.equal(trackedHelmetFit(null,p=>p),null);
});

test('Captain helmet socket spacing fits the eyes and remains stable through yaw',()=>{
 const project=p=>({x:400+p.x*600,y:300-p.y*600});
 for(const yaw of [0,.6,1.1]){
  const p=Array.from({length:478},()=>({x:0,y:0,z:0}));
  p[10]={x:0,y:.18,z:0};p[152]={x:0,y:-.32,z:0};
  for(const [index,x] of [[33,-.155],[133,-.095],[263,.155],[362,.095]])p[index]={x:x*Math.cos(yaw),y:0,z:x*Math.sin(yaw)};
  const fit=trackedHelmetFit(p,project,'captain');
  assert.ok(Math.abs(fit.scale*.88-150)<1e-8);
  assert.equal(fit.x,400);assert.equal(fit.y,300);
 }
});

function parseGLB(bytes){
  assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
  const length=bytes.readUInt32LE(12);assert.equal(bytes.readUInt32LE(16),0x4e4f534a);
  const doc=JSON.parse(bytes.toString('utf8',20,20+length));const binStart=20+length;assert.equal(bytes.readUInt32LE(binStart+4),0x004e4942);
  const bin=bytes.subarray(binStart+8);
  const accessor=index=>{const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],size={SCALAR:1,VEC2:2,VEC3:3}[a.type],data=[];for(let i=0;i<a.count;i++){const row=[];for(let j=0;j<size;j++){const off=(v.byteOffset||0)+(a.byteOffset||0)+(i*size+j)*4;row.push(a.componentType===5126?bin.readFloatLE(off):bin.readUInt32LE(off));}data.push(size===1?row[0]:row);}return data;};
  return {doc,bin,accessor};
}
test('Captain America production GLB is fitted to tracking coordinates with embedded textures',async()=>{
  const {doc,bin,accessor}=parseGLB(await readFile(new URL('../dist/assets/3d/captain-america-meshy.glb',import.meta.url)));
  const {has3DModel,modelUrl}=await import('../dist/helmets-3d.mjs');
  assert.equal(has3DModel('captain'),true);
  assert.equal(new URL(modelUrl('captain')).pathname.endsWith('/assets/3d/captain-america-meshy.glb'),true);
  assert.equal(doc.meshes.length,1);assert.equal(doc.nodes.length,1);
  const position=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
  assert.equal(doc.extras.chinStrapRemoved,true);
  assert.ok(Math.abs(position.min[1]-doc.extras.mouthClearanceY)<1e-5);
  assert.ok(Math.abs(position.max[1]-1.43)<1e-5);
  const vertices=accessor(doc.meshes[0].primitives[0].attributes.POSITION);
  assert.ok(vertices.every(p=>p[1]>=-.680001),'no strap or other geometry remains in front of the lower face');
  assert.ok(position.max[2]>.9&&position.min[2]<-1);
  assert.equal(doc.images.length,3);
  for(const image of doc.images){const view=doc.bufferViews[image.bufferView];assert.ok(view.byteLength>0);assert.ok((view.byteOffset||0)+view.byteLength<=bin.length);}
  assert.deepEqual(doc.extras.poseAnchor,[0,-.20,.99]);
});
for(const id of ['spiderman','ironman'])test(id+' GLB contains a closed 3D skull, embedded texture and sealed lenses',async()=>{
  const bytes=await readFile(new URL('../dist/assets/3d/'+id+'-helmet.glb',import.meta.url));assert.ok(bytes.length<3_000_000);
  const {doc,bin,accessor}=parseGLB(bytes);assert.equal(doc.buffers[0].byteLength,bin.length);assert.equal(doc.extras.closedHead,true);
  assert.ok(doc.images.every(image=>Number.isInteger(image.bufferView)&&image.mimeType==='image/png'));
  const shell=doc.meshes.find(mesh=>mesh.name==='Watertight full head shell').primitives[0];
  const p=accessor(shell.attributes.POSITION),normals=accessor(shell.attributes.NORMAL),indices=accessor(shell.indices);
  assert.ok(Math.min(...p.map(v=>v[2]))<-1.1);assert.ok(Math.max(...p.map(v=>v[2]))>.99);assert.ok(Math.max(...p.map(v=>v[0]))>.95);
  for(const normal of normals)assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-5);
  for(const material of doc.materials)assert.equal(material.alphaMode,'OPAQUE');
  assert.equal(doc.meshes.filter(m=>m.name.includes('opaque lens')).length,2);
  // UV seams may duplicate vertices; weld positions before counting shell edges.
  const keys=p.map(v=>v.map(n=>Math.round(n*1e5)).join(',')),vertices=new Map();for(const key of keys)if(!vertices.has(key))vertices.set(key,vertices.size);
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3){const face=indices.slice(i,i+3).map(index=>vertices.get(keys[index]));assert.equal(new Set(face).size,3);for(const [a,b] of [[face[0],face[1]],[face[1],face[2]],[face[2],face[0]]]){const key=a<b?a+':'+b:b+':'+a;edges.set(key,(edges.get(key)||0)+1);}}
  for(const count of edges.values())assert.equal(count,2,'the head shell must have no open edges');
  if(id==='ironman')assert.equal(doc.meshes.filter(m=>m.name.includes('sealed ear guard')).length,2);
  assert.ok(doc.meshes.some(m=>/Rear/.test(m.name)),'back of head must have authored geometry details');
});

test('production Iron Man faceplate physically removes rear and ear geometry and keeps opaque lenses',async()=>{
 const {doc,accessor}=parseGLB(await readFile(new URL('../dist/assets/3d/ironman-front-mask.glb',import.meta.url)));
 const {modelUrl}=await import('../dist/helmets-3d.mjs');
 assert.ok(modelUrl('ironman').endsWith('/ironman-front-mask.glb'));
 assert.equal(doc.extras.frontOnly,true);assert.equal(doc.extras.closedHead,false);
 assert.equal(doc.meshes.length,5);
 assert.equal(doc.meshes.filter(m=>m.name.includes('opaque lens')).length,2);
 assert.ok(!doc.meshes.some(m=>/Rear|ear guard|Side armor|Watertight/.test(m.name)));
 for(const mesh of doc.meshes)for(const primitive of mesh.primitives){
  const positions=accessor(primitive.attributes.POSITION),uvs=accessor(primitive.attributes.TEXCOORD_0),normals=accessor(primitive.attributes.NORMAL),indices=accessor(primitive.indices);
  assert.ok(positions.every(p=>p.every(Number.isFinite)&&p[2]>=doc.extras.cutPlaneZ-1e-6));
  assert.equal(positions.length,uvs.length);assert.equal(positions.length,normals.length);
  assert.ok(normals.every(n=>Math.abs(Math.hypot(...n)-1)<1e-5));
  assert.ok(indices.every(i=>i>=0&&i<positions.length));
  assert.equal(doc.materials[primitive.material].alphaMode,'OPAQUE');
 }
 assert.ok(doc.images.every(image=>Number.isInteger(image.bufferView)));
});

test('Batman Meshy faceplate keeps both ears and genuine eye openings with no rear enclosure',async()=>{
 const {doc,accessor}=parseGLB(await readFile(new URL('../dist/assets/3d/batman-front-mask.glb',import.meta.url)));
 const {modelUrl}=await import('../dist/helmets-3d.mjs');
 assert.ok(modelUrl('batman').endsWith('/batman-front-mask.glb'));
 assert.equal(doc.extras.frontOnly,true);assert.equal(doc.extras.closedHead,false);
 assert.equal(doc.images.length,3);
 const primitive=doc.meshes[0].primitives[0],p=accessor(primitive.attributes.POSITION),idx=accessor(primitive.indices);
 assert.ok(p.every(v=>v.every(Number.isFinite)&&v[2]+.25*v[1]+.0215>=-1e-6));
 for(const sign of [-1,1])assert.ok(p.some(v=>v[0]*sign>.4&&v[1]>1.8),'both pointed ears survive the rear cut');
 for(const x of [-.45,.45]){
  const y=-.2;let hits=0;
  for(let i=0;i<idx.length;i+=3){
   const [a,b,c]=idx.slice(i,i+3).map(j=>p[j]);
   const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-10)continue;
   const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den;
   const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;
   if(u>=0&&v>=0&&u+v<=1)hits++;
  }
  assert.equal(hits,0,'no front or rear triangles cover either eye opening');
 }
});

test('Meshy production mask keeps original geometry and lens-only weights without a rear shell',async()=>{
 const bytes=await readFile(new URL('../dist/assets/3d/spiderman-meshy.glb',import.meta.url));
 const {doc,accessor}=parseGLB(bytes);assert.equal(doc.extras.closedHead,false);assert.equal(doc.extras.reactiveLenses,true);
 const mesh=doc.meshes.find(m=>m.name.startsWith('Meshy Crimson'));
 const weights=accessor(mesh.primitives[0].attributes._LENS_WEIGHT);
 const coords=accessor(mesh.primitives[0].attributes._LENS_COORD);
 const blinkWeights=accessor(mesh.primitives[0].attributes._BLINK_WEIGHT);
 assert.equal(blinkWeights.length,weights.length);
 assert.ok(blinkWeights.every(w=>w>=0&&w<=1));
 assert.ok(weights.every((w,i)=>!w||blinkWeights[i]===1));
 assert.equal(doc.extras.lensFrames.length,2);
 assert.equal(coords.length,weights.length);
 assert.ok(coords.every(p=>p.every(Number.isFinite)));
 for(const sign of [-1,1]){
  const positions=accessor(mesh.primitives[0].attributes.POSITION);
  const lens=coords.filter((_,i)=>weights[i]===1&&positions[i][0]*sign>0);
  assert.ok(lens.some(p=>Math.abs(p[0])<.15&&Math.abs(p[1])<.15),'each lens has a centered glow region');
 }
 assert.ok(weights.filter(v=>v===1).length>2000);assert.ok(weights.filter(v=>v===1).length<weights.length*.05);
 const nodes=doc.scenes[0].nodes.map(i=>doc.nodes[i]);
 assert.equal(doc.meshes.length,1);assert.equal(nodes.length,1);
 assert.ok(!doc.meshes.some(m=>/Rear|Watertight/.test(m.name)));
 for(const view of doc.bufferViews)assert.ok((view.byteOffset||0)+view.byteLength<=doc.buffers[0].byteLength);
});
