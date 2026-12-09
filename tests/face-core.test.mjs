import {test} from 'node:test';
import assert from 'node:assert/strict';
import {neutral,extractExpression,smooth,pickEmotion,EmotionLatch,coverGeometry} from '../dist/face-core.mjs';
import {affineFromTriangles,comicRegions} from '../dist/comic-art.mjs';
function fixture(){const landmarks=Array.from({length:478},()=>({x:.5,y:.5,z:0}));landmarks[33]={x:.35,y:.4};landmarks[263]={x:.65,y:.4};landmarks[1]={x:.5,y:.535};return {faceLandmarks:[landmarks],faceBlendshapes:[{categories:[{categoryName:'mouthSmileLeft',score:.8},{categoryName:'mouthSmileRight',score:.6},{categoryName:'eyeBlinkLeft',score:.9},{categoryName:'eyeBlinkRight',score:.1}]}]};}
test('missing face results do not fabricate tracking',()=>{assert.equal(extractExpression({faceLandmarks:[]}),null);assert.equal(extractExpression(null),null);});
test('comic eye and mouth anchors align with face mesh under skew and mirror',()=>{
 for(const region of Object.values(comicRegions))for(const mirror of [false,true]){
  const source=[...region.eyes,region.mouth],target=[[mirror?340:160,150],[mirror?160:340,165],[250,330]],m=affineFromTriangles(source,target);
  for(let i=0;i<3;i++){const [x,y]=source[i];assert.ok(Math.abs(m[0]*x+m[2]*y+m[4]-target[i][0])<.00001);assert.ok(Math.abs(m[1]*x+m[3]*y+m[5]-target[i][1])<.00001);}
 }
 assert.equal(affineFromTriangles([[1,1],[2,2],[3,3]],[[0,0],[1,0],[0,1]]),null);
});
test('mimicry reads actual blendshape scores and mirrors winks',()=>{const e=extractExpression(fixture());assert.ok(Math.abs(e.smile-.7)<.001);assert.equal(e.blinkLeft,.1);assert.equal(e.blinkRight,.9);assert.equal(extractExpression(fixture(),1,false).blinkLeft,.9);assert.equal(extractExpression(fixture(),2).smile,1);assert.ok(Math.abs(e.roll)<.00001);assert.ok(Math.abs(e.yaw)<.001);});
test('smoothing is independent of rendering frame rate',()=>{const a=neutral(),b={...neutral(),jaw:1};const one=smooth(a,b,100);let many=a;for(let i=0;i<10;i++)many=smooth(many,b,10);assert.ok(Math.abs(one.jaw-many.jaw)<.00001);});
test('emotion characters react to visible expression combinations',()=>{assert.equal(pickEmotion(neutral()),'calm');assert.equal(pickEmotion({...neutral(),smile:.8}),'joy');assert.equal(pickEmotion({...neutral(),browDown:.6}),'anger');assert.equal(pickEmotion({...neutral(),frown:.5}),'sadness');assert.equal(pickEmotion({...neutral(),jaw:.5,wide:.5}),'surprise');});
test('automatic characters resist transient expression flicker',()=>{const latch=new EmotionLatch(),e={...neutral(),smile:.8};latch.update(e,100);assert.equal(latch.update(e,200),'calm');assert.equal(latch.update(e,1100),'joy');latch.update(neutral(),1150);assert.equal(latch.update(e,1250),'joy');});
test('AR landmark projection follows cover crop and mirror',()=>{const normal=coverGeometry(1920,1080,960,960,false);assert.deepEqual(normal.point({x:.5,y:.5}),{x:480,y:480});const mirrored=coverGeometry(1920,1080,960,960,true);const p={x:.7,y:.4};assert.ok(Math.abs(normal.point(p).x+mirrored.point(p).x-960)<.00001);assert.equal(normal.point(p).y,mirrored.point(p).y);});

// Mesh topology must preserve the feature holes when fitted and mirrored.
import {canonicalPoints,triangles} from '../dist/face-topology.mjs';
import {eyeLoops,mouthLoop,faceLoop,drawFittedMask} from '../dist/mask-mesh.mjs';
test('fitted mask topology uses valid face points and non-degenerate triangles',()=>{
 assert.equal(canonicalPoints.length,468);assert.equal(triangles.length,898);
 for(const p of canonicalPoints)for(const n of p)assert.ok(n>=0&&n<=1);
 for(const t of triangles){assert.equal(new Set(t).size,3);for(const index of t)assert.ok(index>=0&&index<468);}
 for(const feature of [...eyeLoops,mouthLoop,faceLoop]){assert.equal(new Set(feature).size,feature.length);for(const index of feature)assert.ok(index<468);}
});
test('demo and thumbnail anchors never enter the live mesh renderer',()=>{
 const anchors={10:{x:.5,y:.32},152:{x:.5,y:.74},234:{x:.32,y:.51},454:{x:.68,y:.51}};
 for(const invalid of [null,anchors,[],new Array(468),[{x:NaN,y:.5}]])assert.equal(drawFittedMask(null,144,132,'spiderman',invalid,()=>{throw Error('Thumbnail must not be projected as a live mesh');}),false);
});
