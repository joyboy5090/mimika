import test from 'node:test';
import assert from 'node:assert/strict';
import {stat,readFile} from 'node:fs/promises';
import {suppliedArt,avatarRowY,maskTransform} from '../dist/supplied-art.mjs';
import {neutral} from '../dist/face-core.mjs';

test('all ten supplied sprites exist as small transparent WebP assets',async()=>{
  assert.equal(Object.keys(suppliedArt).length,5);
  let total=0;
  for(const art of Object.values(suppliedArt))for(const kind of ['avatar','mask']){
    const url=new URL('../dist/assets/runtime/'+art[kind],import.meta.url);
    const bytes=await readFile(url);total+=(await stat(url)).size;
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.equal(bytes.toString('ascii',12,16),'VP8X');
    assert.ok(bytes[20]&0x10,'transparency must be retained');
  }
  assert.ok(total<1_200_000,'sprites should not download the large original PNGs');
});
test('blink deformation is independent for each eye and never folds image rows',()=>{
  for(const region of Object.values(suppliedArt)){
    const e={...neutral(),blinkLeft:1},y=region.eyes[0][1]+.02;
    assert.ok(avatarRowY(y,0,e,region)<y);
    assert.equal(avatarRowY(y,1,e,region),y);
    for(const state of [neutral(),e,{...e,blinkRight:1,jaw:1,wide:1}])for(let side=0;side<2;side++){
      let previous=-1;
      for(let row=0;row<=1024;row++){
        const current=avatarRowY(row/1024,side,state,region);
        assert.ok(current>previous,'deformation must preserve row order');previous=current;
      }
    }
  }
});
test('each supplied mask fits tracked eye and mouth anchors including a mirrored face',()=>{
  for(const [id,region] of Object.entries(suppliedArt))for(const mirrored of [false,true]){
    const image={naturalWidth:709,naturalHeight:1024};
    const target=mirrored?[[390,190],[140,170],[260,390]]:[[140,170],[390,190],[260,390]];
    const m=maskTransform(id,image,target);
    const source=[...region.maskEyes,region.maskMouth];
    source.forEach(([nx,ny],i)=>{const x=nx*image.naturalWidth,y=ny*image.naturalHeight;
      assert.ok(Math.abs(m[0]*x+m[2]*y+m[4]-target[i][0])<1e-7);
      assert.ok(Math.abs(m[1]*x+m[3]*y+m[5]-target[i][1])<1e-7);
    });
  }
});
