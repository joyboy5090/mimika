'use strict';
const $ = id => document.getElementById(id);
const result = $('resultCanvas'), original = $('originalCanvas');
const ctx = result.getContext('2d'), sourceCtx = original.getContext('2d');
const small = document.createElement('canvas'), smallCtx = small.getContext('2d', {willReadFrequently:true});
let stream = null, cameraRequest = 0, currentView = 'pixel', fileName = 'piksel-art', toastTimer, renderFrame;
const palettes = {
  original: ['#253b36','#48685a','#738c72','#a4b69a','#dbd7a5','#eabf82','#ce9468','#987760'],
  retro: ['#1a1c2c','#5d275d','#b13e53','#ef7d57','#ffcd75','#a7f070','#38b764','#257179','#29366f','#3b5dc9','#41a6f6','#73eff7','#f4f4f4','#94b0c2','#566c86','#333c57'],
  gameboy:['#0f380f','#306230','#8bac0f','#9bbc0f'],
  mono:['#20252a','#67717a','#b1babf','#f3f5ee'],
  sunset:['#2d2341','#64385a','#a4506d','#db7b78','#efad8d','#f5d7ae']
};
const rgbPalettes = Object.fromEntries(Object.entries(palettes).map(([key, colors]) => [key, colors.map(hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)))]));
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4000)}
function rangeStyle(input){const percent=(input.value-input.min)/(input.max-input.min)*100;input.style.background=`linear-gradient(to right,#9bb563 ${percent}%,#e8ebdf ${percent}%)`}
function render(){
  const block=Number($('pixelSize').value), contrast=Number($('contrast').value)/100;
  small.width=Math.max(1,Math.round(original.width/block));small.height=Math.max(1,Math.round(original.height/block));
  smallCtx.imageSmoothingEnabled=true;smallCtx.imageSmoothingQuality='high';smallCtx.drawImage(original,0,0,small.width,small.height);
  const pixels=smallCtx.getImageData(0,0,small.width,small.height), data=pixels.data;
  const palette=$('palette').value, colors=rgbPalettes[palette];
  for(let i=0;i<data.length;i+=4){
    let r=Math.max(0,Math.min(255,(data[i]-128)*contrast+128)),g=Math.max(0,Math.min(255,(data[i+1]-128)*contrast+128)),b=Math.max(0,Math.min(255,(data[i+2]-128)*contrast+128));
    if(palette!=='original'){
      let best=Infinity, chosen=colors[0];
      for(const c of colors){const distance=(r-c[0])**2*.3+(g-c[1])**2*.59+(b-c[2])**2*.11;if(distance<best){best=distance;chosen=c}}
      [r,g,b]=chosen;
    }
    data[i]=r;data[i+1]=g;data[i+2]=b;
  }
  smallCtx.putImageData(pixels,0,0);ctx.clearRect(0,0,result.width,result.height);ctx.imageSmoothingEnabled=false;ctx.drawImage(small,0,0,result.width,result.height);
  $('pixelValue').textContent=block+' px';$('contrastValue').textContent=Math.round(contrast*100)+'%';
  $('imageInfo').replaceChildren(document.createTextNode(`${original.width} × ${original.height} px`),Object.assign(document.createElement('b'),{textContent:'·'}),document.createTextNode(`${block} px piksel`));
  $('exportSize').textContent=`${original.width} × ${original.height} px`;
  rangeStyle($('pixelSize'));rangeStyle($('contrast'));
}
function scheduleRender(){cancelAnimationFrame(renderFrame);renderFrame=requestAnimationFrame(render)}
function swatches(){const container=$('swatches');container.replaceChildren();for(const color of palettes[$('palette').value]){const s=document.createElement('span');s.style.background=color;container.append(s)}}
function setView(view){currentView=view;document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-pressed',String(b.dataset.view===view))});original.hidden=view==='pixel';result.style.visibility=view==='original'?'hidden':'visible';original.style.clipPath=view==='compare'?`inset(0 ${100-$('compareRange').value}% 0 0)`:'none';$('compareDivider').hidden=view!=='compare';$('compareRange').hidden=view!=='compare';$('artLabel').textContent=view==='original'?'ASL RASM':view==='compare'?'ASL RASM / PIXEL ART':'PIXEL ART'}
function applySource(image,width,height,name){
  const scale=Math.min(1,2400/Math.max(width,height));width=Math.max(1,Math.round(width*scale));height=Math.max(1,Math.round(height*scale));
  original.width=result.width=width;original.height=result.height=height;sourceCtx.clearRect(0,0,width,height);sourceCtx.drawImage(image,0,0,width,height);
  $('canvasShell').style.aspectRatio=`${width}/${height}`;
  $('canvasShell').style.width=`min(100%, ${Math.round(530*width/height)}px)`;
  $('fileBadge').textContent=name;fileName=name.replace(/\.[^.]+$/,'').replace(/[^\p{L}\p{N}_-]/gu,'-')||'piksel-art';render();setView(currentView);
}
let uploadVersion=0;
async function loadFile(file){
  if(!file)return;
  if(!file.type.startsWith('image/')){toast('Iltimos, rasm formatidagi fayl tanlang.');return}
  if(file.size>20*1024*1024){toast('Rasm hajmi 20 MB dan oshmasligi kerak.');return}
  const version=++uploadVersion;
  const url=URL.createObjectURL(file),img=new Image();
  try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});if(version!==uploadVersion)return;applySource(img,img.naturalWidth,img.naturalHeight,file.name);toast('Rasm tayyor. Endi ijod qilish vaqti!')}catch{toast('Rasmni ochib bo‘lmadi. JPG, PNG yoki WEBP fayl tanlang.')}finally{URL.revokeObjectURL(url);$('fileInput').value=''}
}
function stopCamera(){cameraRequest++;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$('video').srcObject=null;$('video').style.display='none';$('cameraHint').hidden=false;$('startCamera').hidden=false;$('startCamera').disabled=false;$('captureBtn').hidden=true}
function selectSource(mode){if(mode==='upload')stopCamera();$('uploadPanel').hidden=mode!=='upload';$('cameraPanel').hidden=mode!=='camera';$('uploadTab').classList.toggle('active',mode==='upload');$('cameraTab').classList.toggle('active',mode==='camera')}
$('uploadTab').onclick=()=>selectSource('upload');$('cameraTab').onclick=()=>selectSource('camera');
for(const id of ['uploadBtn','newImageBtn'])$(id).onclick=()=>$('fileInput').click();
$('fileInput').onchange=e=>loadFile(e.target.files[0]);
const drop=$('uploadBtn');for(const type of ['dragenter','dragover'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.add('dragging')});for(const type of ['dragleave','drop'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.remove('dragging')});drop.addEventListener('drop',e=>loadFile(e.dataTransfer.files[0]));
window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
$('startCamera').onclick=async()=>{
  if(!navigator.mediaDevices?.getUserMedia){toast('Kamera uchun saytni HTTPS yoki localhost orqali oching.');return}
  const request=++cameraRequest;$('startCamera').disabled=true;
  try{const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1920},height:{ideal:1080}},audio:false});if(request!==cameraRequest){acquired.getTracks().forEach(t=>t.stop());return}stream=acquired;$('video').srcObject=stream;await $('video').play();if(request!==cameraRequest)return;$('video').style.display='block';$('cameraHint').hidden=true;$('startCamera').hidden=true;$('captureBtn').hidden=false}
  catch(error){if(request!==cameraRequest)return;stopCamera();toast(error.name==='NotAllowedError'?'Kameraga ruxsat berilmadi. Brauzer sozlamalarini tekshiring.':error.name==='NotFoundError'?'Kamera topilmadi. Rasm yuklashingiz mumkin.':'Kamerani ishga tushirib bo‘lmadi. Boshqa ilovalar uni ishlatayotganini tekshiring.')}
  finally{if(request===cameraRequest)$('startCamera').disabled=false}
};
$('captureBtn').onclick=()=>{const video=$('video');if(!video.videoWidth){toast('Kamera tayyor bo‘lishini kuting.');return}uploadVersion++;applySource(video,video.videoWidth,video.videoHeight,'kamera-surati');selectSource('upload');toast('Surat olindi!')};
window.addEventListener('pagehide',stopCamera);document.addEventListener('visibilitychange',()=>{if(document.hidden&&stream)stopCamera()});
for(const id of ['pixelSize','contrast'])$(id).addEventListener('input',scheduleRender);
$('palette').onchange=()=>{swatches();scheduleRender()};
document.querySelectorAll('[data-view]').forEach(button=>button.onclick=()=>setView(button.dataset.view));
$('compareRange').oninput=()=>{original.style.clipPath=`inset(0 ${100-$('compareRange').value}% 0 0)`;$('compareDivider').style.left=$('compareRange').value+'%'};
$('downloadBtn').onclick=()=>{render();result.toBlob(blob=>{if(!blob){toast('Saqlab bo‘lmadi. Qayta urinib ko‘ring.');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=fileName+'-pixel.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('Pixel art PNG formatida saqlandi.')} ,'image/png')};
$('resetBtn').onclick=()=>{$('pixelSize').value=12;$('contrast').value=100;$('palette').value='original';swatches();render();toast('Sozlamalar tiklandi.')};
$('helpBtn').onclick=()=>$('helpDialog').showModal();$('closeHelp').onclick=()=>$('helpDialog').close();$('helpDialog').onclick=e=>{if(e.target===$('helpDialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}};
// An original, locally drawn landscape keeps the studio useful before the first upload.
function makeDemo(){
  const c=document.createElement('canvas');c.width=1200;c.height=900;const g=c.getContext('2d');let seed=17;
  const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
  const sky=g.createLinearGradient(0,0,0,580);sky.addColorStop(0,'#8caeaf');sky.addColorStop(.45,'#cbd2bb');sky.addColorStop(1,'#f9dfab');g.fillStyle=sky;g.fillRect(0,0,1200,900);
  const glow=g.createRadialGradient(830,236,15,830,236,290);glow.addColorStop(0,'#f9e6bacc');glow.addColorStop(1,'#f9e6ba00');g.fillStyle=glow;g.fillRect(0,0,1200,600);g.fillStyle='#f5e1af';g.beginPath();g.arc(842,224,58,0,Math.PI*2);g.fill();
  function polygon(points,color){g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
  polygon([[0,410],[80,351],[126,384],[224,251],[318,355],[402,243],[512,337],[608,208],[710,334],[819,294],[905,380],[1048,274],[1200,355],[1200,620],[0,620]],'#9bab9d');
  polygon([[0,516],[95,415],[191,437],[310,282],[411,410],[484,357],[599,438],[688,350],[786,442],[900,361],[1041,475],[1127,394],[1200,426],[1200,710],[0,710]],'#69887b');
  polygon([[310,282],[261,358],[311,337],[345,360]],'#c4c7aa');polygon([[608,208],[562,278],[605,259],[639,285]],'#d8d7b8');
  polygon([[0,455],[112,520],[208,557],[344,598],[512,666],[591,900],[0,900]],'#284e45');
  polygon([[1200,424],[1090,490],[1010,544],[910,590],[819,662],[724,900],[1200,900]],'#345b4b');
  const lake=g.createLinearGradient(0,490,0,900);lake.addColorStop(0,'#b2c2a5');lake.addColorStop(1,'#6b9b8e');polygon([[586,506],[644,506],[681,587],[790,650],[894,900],[312,900],[442,668],[553,578]],lake);
  for(let i=0;i<470;i++){const y=530+random()*370,t=(y-506)/394,center=604+Math.sin(y/90)*10,w=25+t*235;const x=center+(random()-.5)*w*2;g.fillStyle=['#d5d5ad50','#e5d6a557','#4c8a8255','#93b5a344'][Math.floor(random()*4)];g.fillRect(x,y,5+random()*45,1+random()*3)}
  function tree(x,y,size,color){g.fillStyle=color;g.fillRect(x-size*.025,y-size*.85,size*.05,size*.95);for(let j=0;j<4;j++){const top=y-size+j*size*.18,half=size*(.14+j*.05);polygon([[x,top],[x-half,top+size*.4],[x+half,top+size*.4]],color)}}
  for(let i=0;i<165;i++){const y=485+random()*415,side=random()<.5?-1:1,t=(y-480)/420,x=600+side*(120+t*200+random()*400);tree(x,y,25+t*120+random()*40,['#244e42','#305d4c','#416b53','#244b3e'][Math.floor(random()*4)])}
  polygon([[0,835],[122,795],[244,835],[325,900],[0,900]],'#233e34');polygon([[1200,812],[1089,780],[951,834],[894,900],[1200,900]],'#2c4635');
  for(let i=0;i<1050;i++){const x=random()*1200,y=710+random()*190;if(x<260||x>965){g.fillStyle=['#b5b176','#71885a','#8f9b62','#c6b77b'][Math.floor(random()*4)];g.fillRect(x,y,2+random()*6,2+random()*4)}}
  applySource(c,1200,900,'Namuna rasm');
}
swatches();makeDemo();setView('pixel');
