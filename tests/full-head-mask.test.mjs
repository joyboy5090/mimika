import test from 'node:test';
import assert from 'node:assert/strict';
import {fullHeadGeometry,isClosedMask} from '../dist/full-head-mask.mjs';

function face(){const p=Array.from({length:478},()=>({x:.5,y:.5}));
  for(const [id,x,y] of [[33,.34,.45],[133,.43,.45],[263,.66,.45],[362,.57,.45],[10,.5,.25],[152,.5,.80],[13,.5,.65],[14,.5,.67],[234,.23,.5],[454,.77,.5]])p[id]={x,y};return p;}
test('closed helmets hide real eyes and mouth while open masks keep their openings',()=>{
  for(const id of ['spiderman','ironman','ironman_neon'])assert.equal(isClosedMask(id),true);
  for(const id of ['batman','captain','hulk'])assert.equal(isClosedMask(id),false);
});
test('head coverage extends above the hair and beyond both temples under roll and mirror',()=>{
  const landmarks=face();
  for(const mirror of [false,true])for(const angle of [-.4,0,.4]){
    const point=p=>{const x=(mirror?1-p.x:p.x)*800-400,y=p.y*600-300;return{x:400+x*Math.cos(angle)-y*Math.sin(angle),y:300+x*Math.sin(angle)+y*Math.cos(angle)};};
    const geometry=fullHeadGeometry(landmarks,point);
    assert.ok(geometry.top<geometry.forehead.y-geometry.faceHeight*.45);
    assert.ok(geometry.halfWidth*2>geometry.faceWidth*1.25);
    assert.ok(geometry.bottom>geometry.mouth.y);
    assert.ok(Math.abs(geometry.axis.x**2+geometry.axis.y**2-1)<1e-8);
  }
});
test('degenerate tracking is rejected without producing invalid drawing coordinates',()=>{
  const landmarks=Array.from({length:478},()=>({x:.5,y:.5}));assert.equal(fullHeadGeometry(landmarks,p=>p),null);
});
