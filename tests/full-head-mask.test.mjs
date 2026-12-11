import test from 'node:test';
import assert from 'node:assert/strict';
import {fullHeadGeometry,isClosedMask,spritePlacement,openCaptainEyes} from '../dist/full-head-mask.mjs';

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
    assert.ok(geometry.top<geometry.forehead.y-geometry.faceHeight*.4);
    assert.ok(geometry.halfWidth*2>geometry.faceWidth*1.2);
    assert.ok(geometry.bottom>geometry.mouth.y);
    assert.ok(Math.abs(geometry.axis.x**2+geometry.axis.y**2-1)<1e-8);
  }
});
test('degenerate tracking is rejected without producing invalid drawing coordinates',()=>{
  const landmarks=Array.from({length:478},()=>({x:.5,y:.5}));assert.equal(fullHeadGeometry(landmarks,p=>p),null);
});

test('sprite fitting preserves aspect ratio and does not stretch Hulk or helmet artwork',()=>{
 const frame=fullHeadGeometry(face(),p=>({x:p.x*800,y:p.y*600}));
 for(const dimensions of [[700,1000],[600,800],[240,400]])for(const closed of [false,true]){
  const [width,height]=dimensions,sprite={canvas:{width,height},eye:{x:width*.5,y:height*.53}},p=spritePlacement(frame,sprite,closed);
  assert.ok(Math.abs(p.width/p.height-width/height)<1e-10);
  assert.ok(p.width>=frame.faceWidth*1.18);
  if(closed)assert.ok(Math.abs(p.y+p.height-frame.bottom)<1e-9);
 }
});
test('Captain America black sockets become transparent without removing the helmet',()=>{
 const width=100,height=100,pixels=new Uint8ClampedArray(width*height*4).fill(255);
 const pixel=(x,y,color)=>pixels.set(color,(y*width+x)*4);
 pixel(27,53,[8,10,12,255]);pixel(73,53,[4,4,4,255]);pixel(50,53,[8,10,12,255]);pixel(27,30,[8,10,12,255]);pixel(30,54,[60,70,80,255]);
 openCaptainEyes(pixels,width,height);
 assert.equal(pixels[(53*width+27)*4+3],0);assert.equal(pixels[(53*width+73)*4+3],0);
 assert.equal(pixels[(53*width+50)*4+3],255);assert.equal(pixels[(30*width+27)*4+3],255);assert.equal(pixels[(54*width+30)*4+3],255);
});
