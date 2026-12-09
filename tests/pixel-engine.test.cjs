const {test} = require('node:test');
const assert = require('node:assert/strict');
const {process:convert, palettes} = require('../dist/pixel-engine.js');
const input = new Uint8ClampedArray([20,20,30,255, 60,90,110,255, 140,90,130,128, 230,210,80,255, 0,0,0,0, 200,100,70,255]);
test('every quantized pixel belongs to its selected palette and retains alpha',()=>{
  for(const palette of Object.keys(palettes).filter(p=>p!=='original')){
    const result=convert(input,3,2,{palette});
    const allowed=new Set(palettes[palette].map(c=>c.toLowerCase()));
    for(let i=0;i<result.length;i+=4){assert.equal(result[i+3],input[i+3]);if(result[i+3])assert.ok(allowed.has('#'+Array.from(result.slice(i,i+3)).map(c=>c.toString(16).padStart(2,'0')).join('')))}
  }
});
test('preview and export processing is repeatable and preserves the source',()=>{
  const saved=new Uint8ClampedArray(input);
  assert.deepEqual(convert(input,3,2),convert(input,3,2));assert.deepEqual(input,saved);
});
test('original mode with neutral controls preserves visible source colors',()=>{
  const result=convert(input,3,2,{palette:'original',contrast:1,outline:0,dither:0});assert.deepEqual(result,input);
});
test('single pixel and narrow transparent images are valid',()=>{
  assert.equal(convert(new Uint8ClampedArray([120,90,40,255]),1,1).length,4);
  assert.deepEqual(convert(new Uint8ClampedArray(16),1,4),new Uint8ClampedArray(16));
});
test('outline control changes boundary shading but leaves uniform regions alone',()=>{
  const pixels=new Uint8ClampedArray([80,80,80,255,200,200,200,255]);
  const plain=convert(pixels,2,1,{palette:'original',contrast:1,outline:0});
  const sharp=convert(pixels,2,1,{palette:'original',contrast:1,outline:1});
  assert.ok(sharp[0]<plain[0]);
  const flat=new Uint8ClampedArray([80,80,80,255,80,80,80,255]);assert.deepEqual(convert(flat,2,1,{palette:'original',contrast:1,outline:1}),flat);
});
test('dithering adds deterministic texture to a flat midtone',()=>{
  const flat=new Uint8ClampedArray(4*4*4);for(let i=0;i<flat.length;i+=4){flat.set([139,139,139,255],i)}
  const plain=convert(flat,4,4,{palette:'mono',contrast:1,outline:0,dither:0});
  const textured=convert(flat,4,4,{palette:'mono',contrast:1,outline:0,dither:1});assert.notDeepEqual(plain,textured);
});
