import {drawFullHeadMask,isClosedMask} from './full-head-mask.mjs?v=mask-shape-2';
import {drawSuppliedAccessories,suppliedArt,loadSuppliedImage} from './supplied-art.mjs';
import {canonicalPoints,triangles} from './face-topology.mjs';
import {drawComicTexture,comicRevision,comicReady} from './comic-art.mjs?v=mask-shape-2';
const SIZE=512,xy=index=>canonicalPoints[index].map(value=>value*SIZE);
export const eyeLoops=[[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]];
export const mouthLoop=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
export const faceLoop=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
function path(g,indices){g.beginPath();indices.forEach((index,i)=>i?g.lineTo(...xy(index)):g.moveTo(...xy(index)));g.closePath();}
function polygon(g,points,color){g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();}
function outlineFeature(g,indices,color,width){path(g,indices);g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.stroke();}
function textureFor(id){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;const g=canvas.getContext('2d');
  const [noseX,noseY]=xy(1),[,eyeY]=xy(168),[,lipY]=xy(13);
  const gradient=g.createRadialGradient(245,220,25,256,260,330);
  gradient.addColorStop(0,id==='spiderman'?'#ed4c57':id==='ironman'?'#db6b54':id==='captain'?'#496d9e':'#4b5065');
  gradient.addColorStop(1,id==='spiderman'?'#8d2336':id==='ironman'?'#8d2937':id==='captain'?'#1e3656':'#151e2b');
  if(id==='spiderman'||id==='ironman'){g.fillStyle=gradient;g.fillRect(0,0,SIZE,SIZE);}
  if(id==='spiderman'){
    g.strokeStyle='#552337bb';g.lineWidth=2.1;
    for(let i=0;i<16;i++){const a=i*Math.PI/8;g.beginPath();g.moveTo(noseX,noseY);g.lineTo(noseX+Math.cos(a)*700,noseY+Math.sin(a)*700);g.stroke();}
    for(const r of [42,80,124,174,230,294,370]){g.beginPath();g.ellipse(noseX,noseY,r*.94,r*1.04,0,0,Math.PI*2);g.stroke();}
  }
  if(id==='ironman'){
    const gold=g.createLinearGradient(90,0,430,512);gold.addColorStop(0,'#f8dda0');gold.addColorStop(.42,'#dab56c');gold.addColorStop(1,'#a46c39');
    polygon(g,[[100,60],[208,40],[256,88],[304,40],[412,60],[439,200],[397,280],[418,389],[330,480],[182,480],[94,389],[115,280],[73,200]],gold);
    polygon(g,[[208,40],[256,88],[304,40],[288,145],[224,145]],'#ad7a44');
    g.strokeStyle='#7c542f';g.lineWidth=3;g.beginPath();g.moveTo(100,eyeY+45);g.lineTo(153,lipY-32);g.lineTo(140,lipY+65);g.lineTo(372,lipY+65);g.lineTo(359,lipY-32);g.lineTo(412,eyeY+45);g.stroke();
  }
  if(id==='batman'||id==='captain'){
    const leftCheek=xy(123),rightCheek=xy(352),bridge=xy(4);
    g.fillStyle=gradient;g.beginPath();g.moveTo(0,0);g.lineTo(SIZE,0);g.lineTo(SIZE,rightCheek[1]+40);g.lineTo(...rightCheek);g.lineTo(bridge[0]+30,bridge[1]+12);g.lineTo(...bridge);g.lineTo(bridge[0]-30,bridge[1]+12);g.lineTo(...leftCheek);g.lineTo(0,leftCheek[1]+40);g.closePath();g.fill();
    if(id==='captain'){g.fillStyle='#f0eee2';g.font='bold 84px sans-serif';g.textAlign='center';g.fillText('A',256,125);}
    else{polygon(g,[[224,eyeY-13],[256,bridge[1]+7],[288,eyeY-13],[256,eyeY-50]],'#253041');}
  }
  if(id==='superman'){
    polygon(g,[[0,0],[512,0],[500,155],[420,137],[330,110],[230,145],[130,133],[0,180]],'#242533');
    g.strokeStyle='#242533';g.lineWidth=18;g.lineCap='round';g.beginPath();g.moveTo(265,102);g.bezierCurveTo(332,134,320,177,286,174);g.stroke();
  }
  const center=loop=>loop.reduce((p,index)=>{const q=xy(index);return[p[0]+q[0]/loop.length,p[1]+q[1]/loop.length];},[0,0]);
  const comic=drawComicTexture(g,id,SIZE,[...eyeLoops.map(center),center(mouthLoop)]);
  if(id!=='superman'&&!comic){
    for(const loop of eyeLoops){outlineFeature(g,loop,id==='ironman'?'#6f513e':'#202433',27);outlineFeature(g,loop,id==='ironman'?'#c5f3ff':'#f4ecd5',16);outlineFeature(g,loop,'#33293c',3);}
  }
  // Closed helmets retain their own opaque eyes and mouth.
  if(!isClosedMask(id)){
    g.globalCompositeOperation='destination-out';
    for(const loop of eyeLoops){path(g,loop);g.fill();g.lineWidth=3;g.stroke();}
    path(g,mouthLoop);g.fill();g.lineWidth=2;g.stroke();g.globalCompositeOperation='source-over';
  }
  return canvas;
}
function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Mask shader compilation failed');return s;}
class FaceMeshRenderer{
  constructor(){
    this.canvas=document.createElement('canvas');
    const gl=this.gl=this.canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:true});
    if(!gl)throw Error('WebGL unavailable');
    const program=this.program=gl.createProgram();
    gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,'attribute vec3 position;attribute vec2 uv;attribute float shade;varying vec2 tex;varying float lighting;void main(){gl_Position=vec4(position,1.0);tex=uv;lighting=shade;}'));
    gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D mask;varying vec2 tex;varying float lighting;void main(){vec4 c=texture2D(mask,tex);if(c.a<0.01)discard;float a=c.a;gl_FragColor=vec4(c.rgb*lighting*a,a);}'));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Mask shader linking failed');gl.useProgram(program);
    this.position=gl.createBuffer();this.shade=gl.createBuffer();
    this.bindAttribute(this.position,'position',3);
    const uv=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,uv);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(canonicalPoints.flat()),gl.STATIC_DRAW);this.bindAttribute(uv,'uv',2);
    const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles.flat()),gl.STATIC_DRAW);
    this.bindAttribute(this.shade,'shade',1);this.textures=new Map();
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
    this.vertices=new Float32Array(468*3);this.lighting=new Float32Array(468);
    this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.lost=true;});
  }
  bindAttribute(buffer,name,size){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const loc=gl.getAttribLocation(this.program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);}
  draw(id,landmarks,point,w,h){
    if(this.lost)return null;const gl=this.gl;
    const probe=point(landmarks[33]);
    const revision=comicRevision();
    if(this.lastLandmarks===landmarks&&this.lastId===id&&this.canvas.width===w&&this.canvas.height===h&&this.lastProbeX===probe.x&&this.lastRevision===revision)return this.canvas;
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    gl.viewport(0,0,w,h);gl.useProgram(this.program);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const key=id+':'+revision;
    if(!this.textures.has(key)){
      const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,textureFor(id));this.textures.set(key,t);
    }
    gl.bindTexture(gl.TEXTURE_2D,this.textures.get(key));
    const noseZ=landmarks[1].z||0,faceWidth=Math.abs(landmarks[454].x-landmarks[234].x)||.2;
    for(let i=0;i<468;i++){const p=point(landmarks[i]);this.vertices[i*3]=p.x/w*2-1;this.vertices[i*3+1]=1-p.y/h*2;this.vertices[i*3+2]=Math.max(-.95,Math.min(.95,landmarks[i].z||0));this.lighting[i]=Math.max(.64,Math.min(1.08,1.05-((landmarks[i].z||0)-noseZ)/faceWidth*.55));}
    gl.bindBuffer(gl.ARRAY_BUFFER,this.position);gl.bufferData(gl.ARRAY_BUFFER,this.vertices,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.shade);gl.bufferData(gl.ARRAY_BUFFER,this.lighting,gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES,triangles.length*3,gl.UNSIGNED_SHORT,0);
    this.lastLandmarks=landmarks;this.lastId=id;this.lastProbeX=probe.x;this.lastRevision=revision;return this.canvas;
  }
}
let renderer,failed=false;
export function drawFittedMask(g,w,h,id,landmarks,point){
  // Thumbnail/demo anchors are a small keyed object, not a tracked face mesh.
  if(!landmarks||!Number.isInteger(landmarks.length)||landmarks.length<468)return false;
  for(let i=0;i<468;i++){const p=landmarks[i];if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;}
  if(drawFullHeadMask(g,id,landmarks,point))return true;
  if(!failed){try{renderer??=new FaceMeshRenderer();const image=renderer.draw(id,landmarks,point,w,h);if(image){g.drawImage(image,0,0);drawAccessories(g,id,landmarks,point);return true;}}catch{failed=true;}}
  // Geometry-based fallback still follows the actual face contour and eye positions.
  const face=faceLoop.map(index=>point(landmarks[index]));
  g.save();g.beginPath();face.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();
  for(const loop of (isClosedMask(id)?[]:[...eyeLoops,mouthLoop])){loop.forEach((index,i)=>{const p=point(landmarks[index]);i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y);});g.closePath();}g.clip('evenodd');
  const minX=Math.min(...face.map(p=>p.x)),maxX=Math.max(...face.map(p=>p.x)),minY=Math.min(...face.map(p=>p.y)),maxY=Math.max(...face.map(p=>p.y));
  g.globalAlpha=1;g.drawImage(textureFor(id),minX,minY,maxX-minX,maxY-minY);g.restore();
  drawAccessories(g,id,landmarks,point);return true;
}
function drawAccessories(g,id,landmarks,point){
  if(suppliedArt[id]&&loadSuppliedImage(id,'mask')){drawSuppliedAccessories(g,id,landmarks,point);return;}
  if(id!=='batman'&&id!=='captain')return;
  const l=point(landmarks[33]),r=point(landmarks[263]),forehead=point(landmarks[10]);
  let ax=r.x-l.x,ay=r.y-l.y;const length=Math.hypot(ax,ay);if(length<1)return;
  if(ax<0){ax=-ax;ay=-ay;}ax/=length;ay/=length;
  const local=(x,y)=>[forehead.x+ax*x-ay*y,forehead.y+ay*x+ax*y];
  const width=Math.hypot(point(landmarks[454]).x-point(landmarks[234]).x,point(landmarks[454]).y-point(landmarks[234]).y);
  if(id==='batman')for(const sign of [-1,1])polygon(g,[local(sign*width*.32,width*.13),local(sign*width*.43,-width*.27),local(sign*width*.49,width*.25)],'#303848');
  else for(const sign of [-1,1])polygon(g,[local(sign*width*.48,width*.24),local(sign*width*.66,width*.1),local(sign*width*.61,width*.29),local(sign*width*.48,width*.38)],'#d6e2e6');
}
