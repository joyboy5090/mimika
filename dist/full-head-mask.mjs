import {loadSuppliedImage,suppliedArt} from './supplied-art.mjs';

export const isClosedMask=id=>['spiderman','ironman','ironman_neon'].includes(id);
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
  const halfWidth=faceWidth*.61,top=forehead.y-faceHeight*.42,bottom=chin.y+faceHeight*.04;
  return {center,axis,eyeDistance,faceHeight,faceWidth,halfWidth,top,bottom,mouth,forehead};
}

const prepared=new Map();let maskLayer;
const eyeLoops=[[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]];

// Restrict the dark-pixel removal to Captain America's two original eye sockets.
// Helmet fabric, stitching and the bridge remain intact.
export function openCaptainEyes(pixels,width,height){
  for(const [left,right] of [[.08,.45],[.55,.93]]){
    for(let y=Math.floor(height*.455);y<height*.635;y++)for(let x=Math.floor(width*left);x<width*right;x++){
      const i=(y*width+x)*4,max=Math.max(pixels[i],pixels[i+1],pixels[i+2]);
      if(max<54)pixels[i+3]=0;
    }
  }
}
function prepareSprite(id,image){
  if(prepared.has(id))return prepared.get(id);
  const source=document.createElement('canvas');source.width=image.naturalWidth;source.height=image.naturalHeight;
  const c=source.getContext('2d',{willReadFrequently:true}),w=source.width,h=source.height;
  if(id==='hulk'){
    // Keep the actual hair, ears, cheeks and chin; exclude the printed shoulders
    // and splashes. This is a source-alpha cutout, never an added colored shape.
    c.beginPath();for(const [i,p] of [[.15,0],[.85,0],[.85,.57],[.755,.60],[.745,.72],[.67,.85],[.50,.90],[.33,.85],[.255,.72],[.245,.60],[.15,.57]].entries())i?c.lineTo(p[0]*w,p[1]*h):c.moveTo(p[0]*w,p[1]*h);c.closePath();c.clip();
  }
  c.drawImage(image,0,0);
  const data=c.getImageData(0,0,w,h);
  if(id==='captain'){openCaptainEyes(data.data,w,h);c.putImageData(data,0,0);}
  let minX=w,minY=h,maxX=-1,maxY=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data.data[(y*w+x)*4+3]>20){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  if(maxX<minX)return null;
  const canvas=document.createElement('canvas');canvas.width=maxX-minX+1;canvas.height=maxY-minY+1;canvas.getContext('2d').drawImage(source,minX,minY,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
  const art=suppliedArt[id],eyes=art.maskEyes;
  const eye={x:(eyes[0][0]+eyes[1][0])/2*w-minX,y:(eyes[0][1]+eyes[1][1])/2*h-minY};
  const sprite={canvas,eye};prepared.set(id,sprite);return sprite;
}
export function spritePlacement(frame,sprite,closed){
  const w=sprite.canvas.width,h=sprite.canvas.height;
  if(closed){
    const scale=Math.max(frame.faceWidth*1.18/w,(frame.bottom-frame.top)/h);
    return {x:-sprite.eye.x*scale,y:frame.bottom-h*scale,width:w*scale,height:h*scale,scale};
  }
  const scale=Math.max(frame.faceWidth*1.18/w,frame.bottom/Math.max(1,h-sprite.eye.y));
  return {x:-sprite.eye.x*scale,y:-sprite.eye.y*scale,width:w*scale,height:h*scale,scale};
}
export function drawFullHeadMask(g,id,landmarks,point){
  const artId=id==='ironman_neon'?'ironman':id;if(!suppliedArt[artId])return false;
  const image=loadSuppliedImage(artId,'mask');if(!image)return false;
  const frame=fullHeadGeometry(landmarks,point);if(!frame)return false;
  const sprite=prepareSprite(artId,image);if(!sprite)return false;
  const placement=spritePlacement(frame,sprite,isClosedMask(id));
  maskLayer??=document.createElement('canvas');
  if(maskLayer.width!==g.canvas.width||maskLayer.height!==g.canvas.height){maskLayer.width=g.canvas.width;maskLayer.height=g.canvas.height;}
  const layer=maskLayer.getContext('2d');layer.clearRect(0,0,maskLayer.width,maskLayer.height);
  const {center,axis}=frame;
  layer.save();layer.transform(axis.x,axis.y,-axis.y,axis.x,center.x,center.y);
  // One uniformly scaled sprite preserves the original silhouette and proportions.
  // There are no fill calls, solid backplates, or separately stretched bands.
  layer.drawImage(sprite.canvas,placement.x,placement.y,placement.width,placement.height);layer.restore();
  if(id==='captain'||id==='batman'){
    // Cut the wearer's actual eyelids as well, accommodating head proportions
    // without ever punching holes through the camera image underneath.
    layer.globalCompositeOperation='destination-out';
    for(const loop of eyeLoops){layer.beginPath();loop.forEach((index,i)=>{const p=point(landmarks[index]);i?layer.lineTo(p.x,p.y):layer.moveTo(p.x,p.y);});layer.closePath();layer.fill();layer.lineWidth=3;layer.stroke();}
    layer.globalCompositeOperation='source-over';
  }
  g.save();g.globalAlpha=1;g.drawImage(maskLayer,0,0);g.restore();return true;
}
