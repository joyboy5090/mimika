import {affineFromTriangles} from './art-geometry.mjs';
import {canonicalPoints} from './face-topology.mjs';

// Anchors are fractions of each original image, including its transparent margin.
export const suppliedArt={
  spiderman:{avatar:'avatar-mini_spiderman.webp',mask:'mask-spiderman.webp',eyes:[[.40,.314],[.60,.314]],mouth:[.50,.423],maskEyes:[[.28,.585],[.72,.585]],maskMouth:[.50,.87]},
  ironman:{avatar:'avatar-mini_ironman.webp',mask:'mask-iron_man.webp',eyes:[[.44,.22],[.61,.20]],mouth:[.53,.32],maskEyes:[[.28,.56],[.72,.56]],maskMouth:[.50,.87]},
  hulk:{avatar:'avatar-mini_hulk.webp',mask:'mask-hulk.webp',eyes:[[.415,.275],[.555,.275]],mouth:[.49,.365],maskEyes:[[.36,.48],[.60,.48]],maskMouth:[.48,.68]},
  captain:{avatar:'avatar-mini_captain_america.webp',mask:'mask-captain_america.webp',eyes:[[.395,.28],[.59,.28]],mouth:[.49,.39],maskEyes:[[.27,.535],[.72,.535]],maskMouth:[.50,.81]},
  batman:{avatar:'avatar-mini_batman.webp',mask:'mask-batman.webp',eyes:[[.41,.365],[.55,.365]],mouth:[.49,.46],maskEyes:[[.28,.67],[.74,.67]],maskMouth:[.51,.91]}
};
const images=new Map(),listeners=new Set();let revision=0;
const maskFaceBounds={spiderman:[.03,.99],ironman:[.02,.99],hulk:[.20,.90],captain:[.02,.99],batman:[.30,.96]};
export function suppliedRevision(){return revision;}
export function onSuppliedReady(callback){listeners.add(callback);return()=>listeners.delete(callback);}
export function loadSuppliedImage(id,kind){
  const file=suppliedArt[id]?.[kind];if(!file||typeof Image==='undefined')return null;
  let image=images.get(file);
  if(!image){image=new Image();images.set(file,image);image.onload=()=>{revision++;for(const fn of listeners)fn(id,kind);};image.onerror=()=>{revision++;};image.src=new URL('./assets/runtime/'+file,import.meta.url).href;}
  return image.complete&&image.naturalWidth>0?image:null;
}
export function preloadSuppliedArt(){for(const id of Object.keys(suppliedArt))for(const kind of ['avatar','mask'])loadSuppliedImage(id,kind);}
function contain(g,image,w,h,padding=.04){const scale=Math.min(w*(1-padding*2)/image.naturalWidth,h*(1-padding*2)/image.naturalHeight);const dw=image.naturalWidth*scale,dh=image.naturalHeight*scale;g.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh);}
export function drawSuppliedThumbnail(g,w,h,id,mode){const image=loadSuppliedImage(id,mode==='filter'?'mask':'avatar');if(!image)return false;contain(g,image,w,h,.035);return true;}

// The scanline deformation closes each eye independently while keeping the PNG alpha.
// It also expands the mouth area and follows head pose without painting over the art.
export function avatarRowY(y,side,e,region){
  const eye=region.eyes[side][1],d=y-eye,blink=side?e.blinkRight:e.blinkLeft;
  const eyeBand=Math.exp(-d*d/(2*.032**2));
  const eyeY=y-(blink||0)*d*eyeBand*.94+(e.wide||0)*d*eyeBand*.22;
  const mouthDelta=eyeY-region.mouth[1],mouthBand=Math.exp(-mouthDelta*mouthDelta/(2*.055**2));
  return eyeY+(e.jaw||0)*mouthDelta*mouthBand*.85;
}
let deformationCanvas;
export function drawSuppliedAvatar(g,w,h,id,e,time=0,mini=false){
  const image=loadSuppliedImage(id,'avatar');if(!image)return false;
  if(mini){contain(g,image,w,h);return true;}
  const region=suppliedArt[id],sw=image.naturalWidth,sh=image.naturalHeight;
  const scale=Math.min(w*.72/sw,h*.83/sh),dw=sw*scale,dh=sh*scale;
  deformationCanvas??=document.createElement('canvas');
  if(deformationCanvas.width!==sw||deformationCanvas.height!==sh){deformationCanvas.width=sw;deformationCanvas.height=sh;}
  const buffer=deformationCanvas.getContext('2d');buffer.clearRect(0,0,sw,sh);buffer.imageSmoothingEnabled=false;
  const split=Math.round(sw/2);
  for(let side=0;side<2;side++)for(let row=0;row<sh;row+=4){
    const height=Math.min(4,sh-row),top=Math.round(avatarRowY(row/sh,side,e,region)*sh),bottom=Math.round(avatarRowY((row+height)/sh,side,e,region)*sh);
    const x=side?split:0,width=side?sw-split:split;
    const mouthBand=Math.exp(-(((row/sh-region.mouth[1])/.035)**2));
    const stretch=1+((e.smile||0)*.12-(e.pucker||0)*.10)*mouthBand;
    const mouthX=region.mouth[0]*sw,drawX=mouthX+(x-mouthX)*stretch;
    // Adjacent integer rows are composed at source resolution before one smooth
    // scaling pass, avoiding the horizontal seams caused by subpixel strips.
    if(bottom>top)buffer.drawImage(image,x,row,width,height,drawX,top,width*stretch,bottom-top);
  }
  g.save();g.translate(w*.5+(e.yaw||0)*w*.045,h*.53+Math.sin(time/1100)*3+(e.pitch||0)*h*.025);g.rotate((e.roll||0)*.65);g.scale(1-Math.abs(e.yaw||0)*.18,1);
  g.drawImage(deformationCanvas,-dw/2,-dh/2,dw,dh);
  g.restore();return true;
}
export function maskTransform(id,image,anchors){const region=suppliedArt[id];return region?affineFromTriangles([...region.maskEyes,region.maskMouth].map(([x,y])=>[x*image.naturalWidth,y*image.naturalHeight]),anchors):null;}
export function drawSuppliedTexture(g,id,size,anchors){
  const image=loadSuppliedImage(id,'mask');if(!image)return false;
  const matrix=maskTransform(id,image,anchors);if(!matrix)return false;
  g.clearRect(0,0,size,size);g.save();
  // Eye-to-mouth alignment alone crops tall helmets and forehead emblems. Fit
  // forehead and chin too, with continuous bands that preserve the eye anchors.
  const region=suppliedArt[id],[top,bottom]=maskFaceBounds[id],sh=image.naturalHeight,sw=image.naturalWidth;
  const eye=(region.maskEyes[0][1]+region.maskEyes[1][1])/2,eyeY=(anchors[0][1]+anchors[1][1])/2;
  const controls=[[top,canonicalPoints[10][1]*size],[eye,eyeY],[region.maskMouth[1],anchors[2][1]],[bottom,canonicalPoints[152][1]*size]];
  for(let band=0;band<controls.length-1;band++){
    const [sourceA,targetA]=controls[band],[sourceB,targetB]=controls[band+1];
    const from=(band===0?0:sourceA)*sh,to=(band===controls.length-2?1:sourceB)*sh;
    const scaleY=(targetB-targetA)/((sourceB-sourceA)*sh),offsetY=targetA-sourceA*sh*scaleY;
    g.setTransform(matrix[0],0,matrix[2],scaleY,matrix[4],offsetY);
    g.drawImage(image,0,from,sw,to-from,0,from,sw,to-from);
  }
  g.restore();return true;
}
export function drawSuppliedPreview(g,w,h,id,e,time=0){
  const image=loadSuppliedImage(id,'mask');if(!image)return false;
  g.save();g.translate(w*.5+(e.yaw||0)*w*.04,h*.53+Math.sin(time/1200)*3);g.rotate((e.roll||0)*.7);g.scale(1-Math.abs(e.yaw||0)*.2,1);g.translate(-w*.5,-h*.5);contain(g,image,w,h,.13);g.restore();return true;
}
// Batman's ears sit outside the face mesh. Fit the original top section to the
// same tracked eye/mouth anchors instead of substituting vector triangles.
export function drawSuppliedAccessories(g,id,landmarks,point){
  if(id!=='batman')return false;const image=loadSuppliedImage(id,'mask');if(!image)return false;
  const center=indices=>{const p=indices.map(i=>point(landmarks[i]));return[p.reduce((n,q)=>n+q.x,0)/p.length,p.reduce((n,q)=>n+q.y,0)/p.length];};
  let eyes=[center([33,133]),center([263,362])];if(eyes[0][0]>eyes[1][0])eyes.reverse();
  const forehead=point(landmarks[10]),l=point(landmarks[234]),r=point(landmarks[454]),width=Math.hypot(r.x-l.x,r.y-l.y)*1.05;
  const height=width*image.naturalHeight*.35/image.naturalWidth;
  g.save();g.translate(forehead.x,forehead.y);g.rotate(Math.atan2(eyes[1][1]-eyes[0][1],eyes[1][0]-eyes[0][0]));
  g.drawImage(image,0,0,image.naturalWidth,image.naturalHeight*.35,-width/2,-height+width*.12,width,height);g.restore();return true;
}
