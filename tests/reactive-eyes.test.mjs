import test from 'node:test';
import assert from 'node:assert/strict';
import {eyeRedness,smoothEyeRedness} from '../dist/reactive-eyes.mjs';
import {extractExpression} from '../dist/face-core.mjs';

test('red eyes respond to furrowed brows, not a blink or squint alone',()=>{
 assert.equal(eyeRedness(),0);
 assert.equal(eyeRedness({blinkLeft:1,blinkRight:1,squint:1,browDown:0}),0);
 assert.ok(eyeRedness({browDown:.8,squint:.8})>.99);
 assert.ok(eyeRedness({browDown:.8,squint:.8,smile:.8})<.25);
 assert.equal(eyeRedness({browDown:NaN,squint:Infinity}),0);
});
test('redness eases in and returns to white without frame-rate dependence',()=>{
 const once=smoothEyeRedness(0,1,100);
 const twice=smoothEyeRedness(smoothEyeRedness(0,1,50),1,50);
 assert.ok(Math.abs(once-twice)<1e-9);
 let value=1;for(let i=0;i<100;i++)value=smoothEyeRedness(value,0,33);
 assert.ok(value<.00001);
});
test('eyeSquint blendshapes are extracted independently of eyeBlink',()=>{
 const face=Array.from({length:478},()=>({x:.5,y:.5}));face[33].x=.3;face[263].x=.7;
 const expression=extractExpression({faceLandmarks:[face],faceBlendshapes:[{categories:[{categoryName:'eyeSquintLeft',score:.8},{categoryName:'eyeSquintRight',score:.6}]}]});
 assert.ok(Math.abs(expression.squint-.7)<1e-9);assert.equal(expression.blinkLeft,0);
});
