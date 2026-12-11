import {affineFromTriangles} from './art-geometry.mjs';
export {affineFromTriangles} from './art-geometry.mjs';
import {drawSuppliedTexture,suppliedRevision} from './supplied-art.mjs';
// User-supplied reference artwork is retained intact; crops happen only while drawing.
export const comicRegions={
  ironman:{head:[154,282,151,338],portrait:[153,278,152,630],eyes:[[182,457],[270,458]],mouth:[230,566],base:'#b63848'},
  captain:{head:[312,282,149,342],portrait:[311,279,151,637],eyes:[[351,451],[429,452]],mouth:[391,553],base:'#285880'},
  spiderman:{head:[467,283,153,342],portrait:[467,280,153,630],eyes:[[477,479],[570,463]],mouth:[535,565],base:'#c23c4c'},
  ironman_neon:{head:[625,282,150,342],portrait:[624,279,151,645],eyes:[[656,456],[743,455]],mouth:[705,569],base:'#b5934e'},
  hulk:{head:[782,265,151,384],portrait:[782,260,151,631],eyes:[[815,467],[894,464]],mouth:[855,557],base:'#609c36'}
};
let image=null,revision=0;const listeners=new Set();
export function onComicReady(callback){listeners.add(callback);ensureComicArt();return()=>listeners.delete(callback);}
export function ensureComicArt(){if(image||typeof Image==='undefined')return;image=new Image();image.onload=()=>{revision++;for(const fn of listeners)fn();};image.onerror=()=>{image=null;};image.src=new URL('./assets/comic-reference-v1.png',import.meta.url).href;}
export function comicRevision(){ensureComicArt();return revision+suppliedRevision();}
export function comicReady(id){ensureComicArt();return !!comicRegions[id]&&!!image?.complete&&image.naturalWidth>0;}
export function drawComicTexture(g,id,size,anchors){
  if(drawSuppliedTexture(g,id,size,anchors))return true;
  if(!comicReady(id))return false;const region=comicRegions[id];
  const transform=affineFromTriangles([...region.eyes,region.mouth],anchors);if(!transform)return false;
  g.fillStyle=region.base;g.fillRect(0,0,size,size);g.save();g.setTransform(...transform);
  const [x,y,w,h]=region.head;g.drawImage(image,x,y,w,h,x,y,w,h);g.restore();return true;
}
export function drawComicThumbnail(g,w,h,id){
  if(!comicReady(id))return false;const [x,y,sw,sh]=comicRegions[id].head;
  g.clearRect(0,0,w,h);g.save();g.beginPath();g.roundRect(0,0,w,h,12);g.clip();g.drawImage(image,x,y,sw,sh,0,0,w,h);g.restore();return true;
}
export function drawComicAvatar(g,w,h,id,e,time=0,mini=false){
  if(!comicReady(id))return false;if(mini)return drawComicThumbnail(g,w,h,id);
  const region=comicRegions[id],[sx,sy,sw,sh]=region.portrait;
  const drawH=h*.78,drawW=Math.min(w*.53,drawH*.65),x=-drawW/2,y=-drawH*.43;
  g.save();g.translate(w*.5+e.yaw*w*.05,h*.51+Math.sin(time/1100)*3);g.rotate(e.roll*.75);g.scale(1-Math.abs(e.yaw)*.25,1);
  g.shadowColor=region.base+'88';g.shadowBlur=32;g.fillStyle='#151221';g.beginPath();g.roundRect(x-5,y-5,drawW+10,drawH+10,14);g.fill();g.shadowBlur=0;
  g.save();g.beginPath();g.roundRect(x,y,drawW,drawH,10);g.clip();
  const eye=(region.eyes[0][1]+region.eyes[1][1])/2-sy,mouth=region.mouth[1]-sy;
  const warp=(sourceY,blink)=>{const eyeDelta=sourceY-eye;const close=-blink*eyeDelta*Math.exp(-eyeDelta*eyeDelta/650)*.94;const jaw=e.jaw*30*Math.exp(-(((sourceY-mouth-28)/70)**2));return (sourceY+close+jaw)/sh*drawH;};
  for(let side=0;side<2;side++)for(let row=0;row<sh;row+=5){const height=Math.min(5,sh-row),blink=side?e.blinkRight:e.blinkLeft,top=warp(row,blink),bottom=warp(row+height,blink);g.drawImage(image,sx+side*sw/2,sy+row,sw/2,height,x+side*drawW/2,y+top,drawW/2+.3,Math.max(.5,bottom-top)+.7);}
  g.restore();g.strokeStyle='#fff2';g.lineWidth=1;g.beginPath();g.roundRect(x,y,drawW,drawH,10);g.stroke();g.restore();return true;
}
