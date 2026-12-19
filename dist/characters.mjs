import {draw3DHelmet,has3DModel} from './helmets-3d.mjs?v=captain-mouth-1';
import {drawSuppliedAvatar,drawSuppliedThumbnail,drawSuppliedPreview} from './supplied-art.mjs';
import {clamp,coverGeometry} from './face-core.mjs';
import {heroes,heroById,drawHeroMask,drawHeroBadge} from './superheroes.mjs?v=captain-mouth-1';
import {drawFittedMask} from './mask-mesh.mjs?v=captain-mouth-1';
import {drawComicAvatar,drawComicThumbnail} from './comic-art.mjs?v=captain-mouth-1';
export const collections={
  avatar:[{id:'fox',name:'Tulki',color:'#e7a273',description:'Qiziquvchan do‘st: tabassum, ko‘z qisish va bosh harakatingizni takrorlaydi.'},{id:'cat',name:'Mushuk',color:'#c8b2ee',description:'Mayin quloqlar, sho‘x tabassum. Mimikangiz bilan jonlanadi.'},{id:'robot',name:'Robot',color:'#a5d5d6',description:'Raqamli do‘stingiz ham kuladi, hayron qoladi va ko‘z qisadi.'},{id:'cloud',name:'Bulut',color:'#e9e0f7',description:'Yengil va yumshoq. Yuz ifodalaringizni takrorlaydigan kichik bulut.'}],
  filter:[{id:'cat',name:'Mushukcha',color:'#d8b1c9',description:'Yuzingizga mos quloqlar, burun va mo‘ylovlar. Boshingiz bilan birga harakatlanadi.'},{id:'glasses',name:'Yulduz ko‘zoynak',color:'#dec183',description:'Ko‘zlaringizga yopishadigan yulduzli ko‘zoynak. Tabassum bilan yaltiraydi.'},{id:'crown',name:'Gulchambar',color:'#b6ce92',description:'Peshonangiz ustida bahor. Bosh burilishiga mos gullar.'},{id:'alien',name:'Kosmik mehmon',color:'#a8d6b8',description:'Antenna, yaltiragan yonoqlar va kichik kosmik do‘st kayfiyati.'}],
  emotion:[{id:'joy',name:'Quvonch',color:'#efc369',description:'Quyoshdek yorqin qahramon. Mimikangiz uning yuzida aks etadi.'},{id:'anger',name:'G‘azab',color:'#df8b86',description:'Olovli va jo‘shqin obraz. Qosh va og‘iz harakatlarini sinab ko‘ring.'},{id:'sadness',name:'Qayg‘u',color:'#93bedf',description:'Moviy tomchi qahramon. Mimikangizni mayin ifodalaydi.'},{id:'surprise',name:'Hayrat',color:'#c5a1e5',description:'Har lahzada yangi kashfiyot. Ko‘zingiz va og‘zingizni ochib ko‘ring.'},{id:'calm',name:'Sokinlik',color:'#a9cdb9',description:'Xotirjam hamroh. Tabiiy yuz harakatiga mos yumshoq animatsiya.'}]
};
collections.avatar=[...heroes,...collections.avatar];
collections.filter=[...heroes.map(hero=>({...hero,description:hero.name+' niqobi yuzingizga mos joylashib, bosh va ko‘z harakatiga ergashadi.'})),...collections.filter];
export const backgrounds={violet:['#30213e','#231b2f','#a77cbd'],ocean:['#153c51','#122733','#76b8cb'],rose:['#583447','#312331','#d398ae'],forest:['#24493e','#172c2a','#89bfa2']};
const shape=(g,points,fill)=>{g.fillStyle=fill;g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fill();};
const ellipse=(g,x,y,rx,ry,fill)=>{g.fillStyle=fill;g.beginPath();g.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);g.fill();};
const line=(g,points,stroke,width=3)=>{g.strokeStyle=stroke;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();};
function rounded(g,x,y,w,h,r,fill){g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
function star(g,x,y,r,color,points=5){g.save();g.translate(x,y);g.beginPath();for(let i=0;i<points*2;i++){const a=i*Math.PI/points-Math.PI/2,rr=i%2?r*.48:r;i?g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):g.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}g.closePath();g.fillStyle=color;g.fill();g.restore();}
function backdrop(g,w,h,key,time){const p=backgrounds[key]||backgrounds.violet;const grad=g.createRadialGradient(w*.52,h*.48,10,w*.52,h*.48,w*.68);grad.addColorStop(0,p[0]);grad.addColorStop(1,p[1]);g.fillStyle=grad;g.fillRect(0,0,w,h);g.strokeStyle=p[2]+'14';g.lineWidth=1;for(const radius of [.25,.39,.55]){g.beginPath();g.arc(w*.5,h*.53,w*radius,0,Math.PI*2);g.stroke();}for(let i=0;i<28;i++){const x=((i*173.7)%w),y=((i*113.9+75)%h)+Math.sin(time/1800+i)*4;ellipse(g,x,y,i%4===0?2:1,i%4===0?2:1,p[2]+'44');}for(const [x,y,r] of [[.21,.35,6],[.78,.42,9],[.73,.75,5]])star(g,w*x,h*y+Math.sin(time/1000+x)*7,r,p[2]+'88',4);}
export function drawAvatar(g,w,h,id,e,time=0,mini=false){
  if(drawSuppliedAvatar(g,w,h,id,e,time,mini)||drawComicAvatar(g,w,h,id,e,time,mini))return;
  const scale=Math.min(w/600,h/600)*(mini?1.05:1.16),cx=w*.5,cy=h*(mini?.55:.56);
  const t=time/1000,bob=Math.sin(t*1.4)*3;
  const colors={fox:['#eeaf7a','#cc8157','#fff1d9'],cat:['#d8c2f4','#a68acb','#f8efff'],robot:['#b8dfe0','#73aaaf','#e8faf6'],cloud:['#f1e7fc','#ba9bd2','#fff7ff'],joy:['#f6d37d','#e6a955','#fff2bf'],anger:['#edaaa0','#c96e71','#ffdbb9'],sadness:['#a3cfe8','#6a9dc5','#d6edfa'],surprise:['#d5b4f4','#a37bcc','#f2dbff'],calm:['#bdddc9','#84b69e','#e3f6dc'],human:['#e4bc9e','#bf947e','#fae2cb']};
  const hero=heroById[id],c=hero?colors.human:(colors[id]||colors.fox);
  g.save();g.translate(cx,cy);g.scale(scale,scale);
  const shadow=g.createRadialGradient(0,178,5,0,178,135);shadow.addColorStop(0,'#0d091b60');shadow.addColorStop(1,'#0d091b00');ellipse(g,0,178,143,20,shadow);
  // Floating shoulders and an original rounded character silhouette.
  if(hero?.cape){g.save();g.rotate(e.roll*.15);shape(g,[[-74,66],[-130,177],[-76,193],[0,183],[76,193],[130,177],[74,66]],hero.cape);g.restore();}
  const body=g.createLinearGradient(0,90,0,180);body.addColorStop(0,hero?.suit||c[0]);body.addColorStop(1,hero?hero.suit:c[1]);
  g.save();g.translate(e.yaw*12,6+bob);g.rotate(e.roll*.22);g.beginPath();g.moveTo(-100,177);g.bezierCurveTo(-106,88,-60,69,0,68);g.bezierCurveTo(60,69,106,88,100,177);g.quadraticCurveTo(0,207,-100,177);g.fillStyle=body;g.fill();
  if(hero){g.save();g.beginPath();g.moveTo(-100,177);g.bezierCurveTo(-106,88,-60,69,0,68);g.bezierCurveTo(60,69,106,88,100,177);g.quadraticCurveTo(0,207,-100,177);g.clip();drawHeroBadge(g,id);g.restore();}
  else if(id==='robot'){rounded(g,-35,124,70,34,12,'#659da4');ellipse(g,-15,141,4,4,'#ddf4e9');ellipse(g,0,141,4,4,'#b0e9df');ellipse(g,15,141,4,4,'#c2e1aa');}
  else{g.strokeStyle=c[2]+'66';g.lineWidth=3;g.beginPath();g.arc(0,109,22,0,Math.PI);g.stroke();}
  g.restore();g.translate(e.yaw*18,bob+e.pitch*15);g.rotate(clamp(e.roll,-.5,.5));
  const head=g.createLinearGradient(-80,-150,90,125);head.addColorStop(0,c[2]);head.addColorStop(.32,c[0]);head.addColorStop(1,c[1]);
  if(id==='fox'||id==='cat'){
    for(const sign of [-1,1]){g.save();g.scale(sign,1);g.beginPath();g.moveTo(53,-76);g.quadraticCurveTo(90,-195,115,-169);g.quadraticCurveTo(145,-128,128,-30);g.closePath();g.fillStyle=c[1];g.fill();shape(g,[[78,-92],[108,-151],[114,-53]],id==='fox'?'#b96660':'#bb88bb');g.restore();}
  }
  if(id==='joy'){for(let i=0;i<12;i++){const a=i*Math.PI/6;g.save();g.rotate(a);rounded(g,-8,-170,16,35,8,'#ebbe65');g.restore();}}
  if(id==='anger'){g.fillStyle=c[1];g.beginPath();g.moveTo(-118,-40);g.quadraticCurveTo(-145,-115,-92,-168);g.quadraticCurveTo(-80,-110,-48,-146);g.quadraticCurveTo(-20,-195,3,-210);g.quadraticCurveTo(-8,-147,34,-155);g.quadraticCurveTo(84,-198,93,-143);g.quadraticCurveTo(146,-115,120,-35);g.fill();}
  if(id==='robot'){
    rounded(g,-141,-70,30,67,11,c[1]);rounded(g,111,-70,30,67,11,c[1]);line(g,[[0,-119],[0,-160]],c[1],9);ellipse(g,0,-164,13,13,c[2]);rounded(g,-119,-119,238,222,48,head);rounded(g,-98,-81,196,129,29,'#345963');
  }else if(id==='cloud'){
    g.fillStyle=head;g.beginPath();g.moveTo(-117,54);g.bezierCurveTo(-175,10,-139,-59,-99,-68);g.bezierCurveTo(-117,-136,-41,-167,-9,-118);g.bezierCurveTo(37,-180,105,-138,104,-90);g.bezierCurveTo(170,-84,176,6,128,48);g.bezierCurveTo(90,123,-81,126,-117,54);g.fill();
  }else if(id==='sadness'){
    g.fillStyle=head;g.beginPath();g.moveTo(0,-190);g.bezierCurveTo(-49,-125,-125,-71,-127,13);g.bezierCurveTo(-130,145,130,145,127,13);g.bezierCurveTo(126,-64,53,-121,0,-190);g.fill();
  }else if(id==='surprise'){
    g.save();g.scale(1,1.02);star(g,0,-7,157,head,5);g.restore();
  }else{
    ellipse(g,0,-9,124,117,head);
    if(id==='fox'){g.fillStyle=c[2];g.beginPath();g.moveTo(-115,-18);g.quadraticCurveTo(-60,-15,-26,22);g.quadraticCurveTo(0,40,26,22);g.quadraticCurveTo(60,-15,115,-18);g.quadraticCurveTo(106,107,0,108);g.quadraticCurveTo(-106,107,-115,-18);g.fill();}
    if(id==='cat'){ellipse(g,0,50,76,50,c[2]);}
  }
  const faceX=e.yaw*27,faceY=e.pitch*13;g.save();g.translate(faceX,faceY);
  if(hero)drawHeroMask(g,id,e);
  // Brows move independently of mouth; open eyes become slits when blinking.
  const eyeY=-29,eyeGap=47,eyeColor=id==='robot'?'#bbf2e1':'#3d2e3e';
  for(const [sign,blink] of (hero&&id!=='superman'?[]:[[-1,e.blinkLeft],[1,e.blinkRight]])){
    const x=sign*eyeGap,open=clamp(1-blink,.03,1),sadLift=id==='sadness'?5:0;
    g.save();g.translate(x,eyeY);g.rotate(sign*(e.smile*.1-e.browDown*.08));
    if(open<.15){g.strokeStyle=eyeColor;g.lineWidth=5;g.beginPath();g.moveTo(-13,1);g.quadraticCurveTo(0,6,13,1);g.stroke();}
    else{ellipse(g,0,0,14,open*(21+e.wide*8),id==='robot'?eyeColor:'#fff8f2');ellipse(g,e.yaw*7,e.pitch*5,7.7,open*13,eyeColor);if(id!=='robot')ellipse(g,-2+e.yaw*7,-5,2.8,open*4,'#ffffff');}
    g.restore();g.strokeStyle=id==='robot'?'#79b4b4':'#775166';g.lineWidth=5;g.lineCap='round';g.beginPath();const browY=-64-e.browUp*15+e.browDown*9;
    g.moveTo(x-14,browY+sign*(e.browDown*12-e.browUp*6-sadLift));g.quadraticCurveTo(x,browY-5,x+14,browY-sign*(e.browDown*12-e.browUp*6-sadLift));g.stroke();
  }
  if(id!=='robot'&&!hero){ellipse(g,-82,13,18,9,'#d77c8c45');ellipse(g,82,13,18,9,'#d77c8c45');}
  if(id==='fox'||id==='cat'){g.fillStyle='#62404c';g.beginPath();g.moveTo(-10,11);g.quadraticCurveTo(0,6,10,11);g.quadraticCurveTo(0,25,-10,11);g.fill();}
  const mouthY=id==='fox'||id==='cat'?43:37,mouthWidth=22+e.smile*24-e.pucker*11,open=e.jaw;
  if(open>.1){g.fillStyle='#573041';g.beginPath();g.ellipse(0,mouthY,mouthWidth,7+open*33,0,0,Math.PI*2);g.fill();g.save();g.beginPath();g.ellipse(0,mouthY,mouthWidth,7+open*33,0,0,Math.PI*2);g.clip();ellipse(g,0,mouthY+13+open*18,mouthWidth*.72,11,'#d58c99');rounded(g,-mouthWidth+3,mouthY-7-open*33,mouthWidth*2-6,14,4,'#fff4da');g.restore();}
  else{g.strokeStyle=id==='robot'?'#b4edda':'#704454';g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(-mouthWidth,mouthY);g.quadraticCurveTo(0,mouthY+8+e.smile*29-e.frown*32,mouthWidth,mouthY);g.stroke();}
  if(id==='cat'){for(const sign of [-1,1]){line(g,[[sign*69,37],[sign*113,29]],'#9c7999',2);line(g,[[sign*73,49],[sign*116,52]],'#9c7999',2);}}
  if(id==='sadness'){g.fillStyle='#74bce7';g.beginPath();g.moveTo(-78,20);g.quadraticCurveTo(-97,48,-78,56);g.quadraticCurveTo(-59,48,-78,20);g.fill();}
  g.restore();g.restore();
}
export function drawFilter(g,w,h,id,e,landmarks,video,mirror,time,matrix,previewYaw){
  if(!video&&has3DModel(id)&&draw3DHelmet(g,w,h,id,{time,previewYaw,expression:e}))return;
  if(!video&&(drawSuppliedPreview(g,w,h,id,e,time)||drawComicAvatar(g,w,h,id,e,time,false)))return;
  let point;
  const sourceWidth=video?.videoWidth||video?.naturalWidth,sourceHeight=video?.videoHeight||video?.naturalHeight;
  if(sourceWidth){const crop=coverGeometry(sourceWidth,sourceHeight,w,h,mirror);g.save();if(mirror){g.translate(w,0);g.scale(-1,1);}g.drawImage(video,crop.x,crop.y,crop.width,crop.height);g.restore();point=crop.point;}
  else{drawAvatar(g,w,h,'human',e,time);const pts={10:{x:.5,y:.32},152:{x:.5,y:.74},234:{x:.32,y:.51},454:{x:.68,y:.51},33:{x:.43,y:.49},263:{x:.57,y:.49},1:{x:.5,y:.56},4:{x:.5,y:.56}};landmarks=pts;point=p=>({x:p.x*w,y:p.y*h});}
  if(!landmarks)return;
  if(has3DModel(id)&&draw3DHelmet(g,w,h,id,{landmarks,point,matrix,mirror,time,aspect:sourceWidth/sourceHeight,expression:e}))return;
  const left=point(landmarks[234]),right=point(landmarks[454]),forehead=point(landmarks[10]),nose=point(landmarks[1]);
  const faceWidth=Math.hypot(right.x-left.x,right.y-left.y);const angle=e.roll;
  if(heroById[id]){
    if(drawFittedMask(g,w,h,id,landmarks,point))return;
    const chin=point(landmarks[152]);const center={x:(forehead.x+chin.x)/2,y:(forehead.y+chin.y)/2};
    const faceHeight=Math.hypot(chin.x-forehead.x,chin.y-forehead.y);
    g.save();g.translate(center.x,center.y);g.rotate(angle);g.scale(faceWidth/248,faceHeight/234);g.globalAlpha=.96;drawHeroMask(g,id,e,{live:true});g.restore();return;
  }
  g.save();g.translate(forehead.x,forehead.y);g.rotate(angle);
  if(id==='cat'){
    for(const sign of [-1,1]){g.save();g.scale(sign,1);g.beginPath();g.moveTo(faceWidth*.2,faceWidth*.06);g.quadraticCurveTo(faceWidth*.25,-faceWidth*.48,faceWidth*.43,-faceWidth*.37);g.quadraticCurveTo(faceWidth*.58,-faceWidth*.21,faceWidth*.46,faceWidth*.19);g.fillStyle='#e4bbd1';g.fill();shape(g,[[faceWidth*.29,0],[faceWidth*.42,-faceWidth*.29],[faceWidth*.44,faceWidth*.08]],'#b982a7');g.restore();}
  }
  if(id==='crown'){for(let i=0;i<7;i++){const a=(i-3)*.3,x=Math.sin(a)*faceWidth*.5,y=-Math.cos(a)*faceWidth*.13;ellipse(g,x,y+faceWidth*.04,faceWidth*.1,faceWidth*.035,'#8eaf76');for(let j=0;j<6;j++){const b=j*Math.PI/3;ellipse(g,x+Math.cos(b)*faceWidth*.045,y+Math.sin(b)*faceWidth*.045,faceWidth*.034,faceWidth*.034,['#edb7cd','#f7dec0','#d2c3f2'][i%3]);}ellipse(g,x,y,faceWidth*.026,faceWidth*.026,'#ebc273');}}
  if(id==='alien'){for(const sign of [-1,1]){g.strokeStyle='#9bdbbb';g.lineWidth=faceWidth*.025;g.beginPath();g.moveTo(sign*faceWidth*.27,0);g.quadraticCurveTo(sign*faceWidth*.43,-faceWidth*.3,sign*faceWidth*.32,-faceWidth*.38);g.stroke();ellipse(g,sign*faceWidth*.32,-faceWidth*.38,faceWidth*.065,faceWidth*.065,'#b8e9cb');ellipse(g,sign*faceWidth*.32-faceWidth*.015,-faceWidth*.395,faceWidth*.02,faceWidth*.02,'#fff8d8');}}
  g.restore();
  if(id==='glasses'){
    const l=point(landmarks[33]),r=point(landmarks[263]),center={x:(l.x+r.x)/2,y:(l.y+r.y)/2};
    g.save();g.translate(center.x,center.y);g.rotate(angle);const gap=Math.hypot(r.x-l.x,r.y-l.y)*.5,radius=faceWidth*.18;
    line(g,[[-gap*.5,0],[gap*.5,0]],'#e8c57e',faceWidth*.018);
    for(const sign of [-1,1]){star(g,sign*gap,0,radius,'#e9bd7c');star(g,sign*gap,0,radius*.76,'#48354bd9');star(g,sign*gap-radius*.2,-radius*.25,radius*.19,'#f5e9c8',4);}g.restore();
  }
  if(id==='cat'||id==='alien'){
    g.save();g.translate(nose.x,nose.y);g.rotate(angle);
    if(id==='cat'){ellipse(g,0,0,faceWidth*.045,faceWidth*.03,'#bc80a0');for(const sign of [-1,1])for(let i=0;i<3;i++)line(g,[[sign*faceWidth*.15,faceWidth*(.06+i*.055)],[sign*faceWidth*.4,faceWidth*(.015+i*.09)]],'#ecd7e9dd',faceWidth*.008);}
    else{for(const sign of [-1,1]){ellipse(g,sign*faceWidth*.26,faceWidth*.12,faceWidth*.09,faceWidth*.045,'#9de0bd88');star(g,sign*faceWidth*.3,faceWidth*.12,faceWidth*.04,'#dafbea',4);}}
    g.restore();
  }
  if(e.smile>.35){for(const sign of [-1,1])star(g,nose.x+sign*faceWidth*.65,nose.y+Math.sin(time/400)*faceWidth*.1,faceWidth*.035,'#f6dfab',4);}
}
export function drawScene(g,w,h,{mode,character,expression,time,background='violet',landmarks,video,mirror=true,matrix,previewYaw}){
  backdrop(g,w,h,background,time);
  if(mode==='filter')drawFilter(g,w,h,character,expression,landmarks,video,mirror,time,matrix,previewYaw);
  else drawAvatar(g,w,h,character,expression,time);
}
export function drawThumbnail(canvas,id,mode){const g=canvas.getContext('2d');g.clearRect(0,0,canvas.width,canvas.height);if(mode==='filter'&&has3DModel(id)&&draw3DHelmet(g,canvas.width,canvas.height,id,{thumbnail:true,previewYaw:-.28}))return;if(drawSuppliedThumbnail(g,canvas.width,canvas.height,id,mode)||drawComicThumbnail(g,canvas.width,canvas.height,id))return;const e={smile:.45,jaw:.04,blinkLeft:0,blinkRight:0,browUp:.1,browDown:0,wide:0,pucker:0,roll:0,yaw:0,pitch:0,frown:0};if(mode==='filter'){g.save();drawFilter(g,canvas.width,canvas.height,id,e,null,null,true,0);g.restore();}else drawAvatar(g,canvas.width,canvas.height,id,e,0,true);}
