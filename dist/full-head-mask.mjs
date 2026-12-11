import {loadSuppliedImage,suppliedArt} from './supplied-art.mjs';

export const isClosedMask=id=>['spiderman','ironman','ironman_neon'].includes(id);
const capColors={spiderman:'#b91e2e',ironman:'#772225',ironman_neon:'#193e55',batman:'#11131a',captain:'#20354e',hulk:'#173c24'};
const faceOutline=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];

// The face detector ends at the forehead. Extrapolate the skull above that
// landmark, keeping coverage independent of expression sensitivity and blinks.
export function fullHeadGeometry(landmarks,point){
  const average=indices=>{const p=indices.map(i=>point(landmarks[i]));return {x:p.reduce((n,q)=>n+q.x,0)/p.length,y:p.reduce((n,q)=>n+q.y,0)/p.length};};
  let eyes=[average([33,133]),average([263,362])];if(eyes[0].x>eyes[1].x)eyes.reverse();
  const eyeDistance=Math.hypot(eyes[1].x-eyes[0].x,eyes[1].y-eyes[0].y);if(eyeDistance<2)return null;
  const axis={x:(eyes[1].x-eyes[0].x)/eyeDistance,y:(eyes[1].y-eyes[0].y)/eyeDistance};
  const center={x:(eyes[0].x+eyes[1].x)/2,y:(eyes[0].y+eyes[1].y)/2};
  const local=p=>({x:(p.x-center.x)*axis.x+(p.y-center.y)*axis.y,y:-(p.x-center.x)*axis.y+(p.y-center.y)*axis.x});
  const forehead=local(point(landmarks[10])),chin=local(point(landmarks[152])),mouth=local(average([13,14]));
  const l=local(point(landmarks[234])),r=local(point(landmarks[454]));
  const faceHeight=chin.y-forehead.y,faceWidth=Math.max(Math.abs(r.x-l.x),eyeDistance*1.9);
  if(faceHeight<4||faceWidth<4||mouth.y<2)return null;
  const halfWidth=faceWidth*.64,top=forehead.y-faceHeight*.50,bottom=chin.y+faceHeight*.06;
  return {center,axis,eyeDistance,faceHeight,faceWidth,halfWidth,top,bottom,mouth,forehead};
}

export function drawFullHeadMask(g,id,landmarks,point){
  const artId=id==='ironman_neon'?'ironman':id;
  if(!suppliedArt[artId])return false;
  const image=loadSuppliedImage(artId,'mask');if(!image)return false;
  const frame=fullHeadGeometry(landmarks,point);if(!frame)return false;
  const {center,axis,faceHeight,halfWidth,top,bottom,mouth,eyeDistance}=frame,art=suppliedArt[artId];
  const eyeY=(art.maskEyes[0][1]+art.maskEyes[1][1])/2;
  // Single continuous image: no detached forehead strip or separate Batman ears.
  // A helmet's eyes/mouth remain opaque pixels from the original PNG.
  const sourceX=[0,art.maskEyes[0][0],(art.maskEyes[0][0]+art.maskEyes[1][0])/2,art.maskEyes[1][0],1];
  const targetX=[-halfWidth,-eyeDistance/2,0,eyeDistance/2,halfWidth];
  const sourceY=id==='batman'?[0,.30,eyeY,art.maskMouth[1],1]:[0,eyeY,art.maskMouth[1],1];
  const targetY=id==='batman'?[top-faceHeight*.48,top,0,mouth.y,bottom]:[top,0,mouth.y,bottom];
  g.save();g.globalAlpha=1;g.transform(axis.x,axis.y,-axis.y,axis.x,center.x,center.y);
  g.fillStyle=capColors[id];
  if(isClosedMask(id)){
    // Fill only the tracked face silhouette under the helmet. This closes PNG
    // borders and subpixel tile seams without adding an oversized colored oval.
    g.beginPath();faceOutline.forEach((index,i)=>{const p=point(landmarks[index]),dx=p.x-center.x,dy=p.y-center.y,x=dx*axis.x+dy*axis.y,y=-dx*axis.y+dy*axis.x;i?g.lineTo(x,y):g.moveTo(x,y);});g.closePath();g.fill();
  }
  // Opaque coverage underneath transparent sprite borders hides the hair volume.
  // Open masks retain their original eye and lower-face openings.
  const baseBottom=-faceHeight*.11;
  g.beginPath();g.moveTo(-halfWidth*.95,-faceHeight*.10);
  g.bezierCurveTo(-halfWidth*1.07,top+faceHeight*.30,-halfWidth*.85,top,0,top);
  g.bezierCurveTo(halfWidth*.85,top,halfWidth*1.07,top+faceHeight*.30,halfWidth*.95,-faceHeight*.10);
  g.lineTo(halfWidth*.95,baseBottom);g.lineTo(-halfWidth*.95,baseBottom);
  g.closePath();g.fill();
  const sw=image.naturalWidth,sh=image.naturalHeight;
  // Piecewise fitting keeps the eye openings at the tracked eyes while expanding
  // the outer helmet to cover the temples, hair, and jaw.
  for(let row=0;row<sourceY.length-1;row++)for(let column=0;column<sourceX.length-1;column++){
    const sx=sourceX[column]*sw,sy=sourceY[row]*sh,width=(sourceX[column+1]-sourceX[column])*sw,height=(sourceY[row+1]-sourceY[row])*sh;
    g.drawImage(image,sx,sy,width,height,targetX[column],targetY[row],targetX[column+1]-targetX[column],targetY[row+1]-targetY[row]);
  }
  g.restore();return true;
}
