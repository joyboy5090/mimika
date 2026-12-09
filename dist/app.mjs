import {neutral,extractExpression,smooth,demoExpression,EmotionLatch} from './face-core.mjs';
import {collections,drawScene,drawThumbnail} from './characters.mjs?v=comic-2';
import {onComicReady,comicRegions} from './comic-art.mjs';
const $=id=>document.getElementById(id), canvas=$('scene'), g=canvas.getContext('2d'), video=$('video');
const selected={avatar:'fox',filter:'cat',emotion:'joy'};
let mode='avatar',background='violet',status='demo',stream=null,detector=null,modelPromise=null,request=0,lastFrame=-1,lastDetect=0,lastTime=performance.now(),lastSeen=0,lastUi=0,trackedFrames=0,fpsStart=0,framesPerSecond=0,landmarks=null,expression=neutral(),target=neutral(),toastTimer;
let latch=new EmotionLatch(),cameraState='demo';
let displayedCharacter='';
const setText=(id,text)=>{const element=$(id);if(element.textContent!==text)element.textContent=text;};
const expressionNames={joy:'☺ Tabassum',anger:'♨ Qosh chimirish',sadness:'☂ Mayin ifoda',surprise:'✦ Hayrat ifodasi',calm:'◉ Tabiiy ifoda'};
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4000);}
function setError(message=''){$('cameraError').hidden=!message;$('cameraError').textContent=message;}
function activeCharacter(){return mode==='emotion'&&$('autoEmotion').checked&&status==='live'?latch.current:selected[mode];}
function updateCharacters(){
  $('characters').replaceChildren();
  for(const character of collections[mode]){
    const b=document.createElement('button');b.className='character'+(character.suit?' superhero':'')+(comicRegions[character.id]?' comic':'');b.dataset.character=character.id;b.setAttribute('aria-label',character.name);
    const thumb=document.createElement('canvas');thumb.width=144;thumb.height=132;thumb.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.textContent=character.name;b.append(thumb,label);
    b.onclick=()=>{selected[mode]=character.id;if(mode==='emotion')$('autoEmotion').checked=false;updateCharacterState();};$('characters').append(b);
    try{drawThumbnail(thumb,character.id,mode);}catch{console.warn('Thumbnail preview unavailable:',character.id);}
  }
  $('pickerTitle').textContent=mode==='filter'?'Filtringizni tanlang':mode==='emotion'?'Emotsiya qahramonlari':'Qahramoningizni tanlang';
  $('characterCount').textContent=collections[mode].length+' OBRAZ';$('autoRow').hidden=mode!=='emotion';$('backgroundSetting').hidden=mode==='filter';
  $('modeNote').textContent={avatar:'Har bir tabassum — yangi harakat.',filter:'Sizning yuzingiz. Yangi bir obraz.',emotion:'Mimika o‘zgaradi. Qahramon ham.'}[mode];
  updateCharacterState();
}
function updateCharacterState(){const id=activeCharacter(),character=collections[mode].find(c=>c.id===id)||collections[mode][0];
  displayedCharacter=id;
  document.querySelectorAll('[data-character]').forEach(b=>{b.classList.toggle('selected',b.dataset.character===id);b.setAttribute('aria-pressed',String(b.dataset.character===id));});
  $('characterDescription').textContent=character.description;$('characterTitle').textContent=mode==='filter'?character.name:`Salom, ${character.name}!`;
  $('stageKicker').textContent={avatar:'SIZNING VIRTUAL QAHRAMONINGIZ',filter:'YUZINGIZGA MOS JONLI FILTR',emotion:'MIMIKANGIZDAN ILHOMLANGAN OBRAZ'}[mode];
}
function setMode(next){mode=next;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));});updateCharacters();updateUi();}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
document.querySelectorAll('[data-background]').forEach(b=>b.onclick=()=>{background=b.dataset.background;document.querySelectorAll('[data-background]').forEach(button=>{button.classList.toggle('active',button===b);button.setAttribute('aria-pressed',String(button===b));});});
$('sensitivity').oninput=()=>{$('sensitivityValue').textContent=(Number($('sensitivity').value)/100).toFixed(1)+'×';};
$('autoEmotion').onchange=updateCharacterState;
$('mirror').onchange=()=>{video.style.transform=$('mirror').checked?'scaleX(-1)':'none';};
function updateUi(){
  const live=status==='live',lost=status==='searching',loading=status==='loading';
  setText('statusLabel',loading?'Yuz kuzatuvi yuklanmoqda…':live?'Yuz kuzatilmoqda':lost?'Kamera yoqilgan · yuz qidirilmoqda':'Demo ko‘rinish');
  $('statusDot').className='status-dot'+(live?' live':lost||loading?' waiting':'');
  setText('fps',live||lost?`${framesPerSecond} FPS · JONLI`:loading?'TAYYORLANMOQDA':'KAMERA O‘CHIQ');
  setText('sceneTag',live?'JONLI · YUZ KUZATUVI':lost?'YUZINGIZNI KAMERAGA TUTING':loading?'MODEL YUKLANMOQDA':'DEMO · MIMIKA NAMUNASI');
  $('cameraInset').hidden=!stream||mode==='filter';
  setText('trackingText',live?'Ko‘z, og‘iz va bosh harakati kuzatilmoqda':lost?'Yorug‘ joyda yuzingizni kameraga to‘g‘ri tuting':loading?'Model tayyorlanmoqda':'Haqiqiy yuz kuzatuvi uchun kamerani yoqing');
  setText('meterHint',live?'Jonli yuz harakati':lost?'Yuz topilmadi · ko‘rsatkichlar kutmoqda':loading?'Yuz kuzatuvi tayyorlanmoqda':'Demo qiymatlar · kamerani yoqib o‘zingiz sinang');
  setText('expressionLabel',live?(expressionNames[latch.current]||expressionNames.calm):lost?'◌ Yuz topilmadi':loading?'◌ Tayyorlanmoqda':'☺ Demo animatsiya');
  $('cameraButton').classList.toggle('running',!!stream||loading);setText('cameraButton',loading?'Yuklashni bekor qilish':stream?'◉ Kamerani o‘chirish':'◉ Kamerani yoqish');
  $('stageOverlay').hidden=!loading;$('snapshotButton').disabled=loading;
  setText('snapshotButton',status==='demo'?'▣ Demo suratni saqlash':'▣ Surat saqlash');
}
async function initializeDetector(){
  if(detector)return detector;if(modelPromise)return modelPromise;
  modelPromise=(async()=>{
    const {FilesetResolver,FaceLandmarker}=await import('./vendor/vision_bundle.mjs');
    const vision=await FilesetResolver.forVisionTasks(new URL('./vendor/wasm/',import.meta.url).href);
    const options={baseOptions:{modelAssetPath:new URL('./models/face_landmarker.task',import.meta.url).href,delegate:'GPU'},runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,minTrackingConfidence:.5};
    try{return await FaceLandmarker.createFromOptions(vision,options);}catch{options.baseOptions.delegate='CPU';return await FaceLandmarker.createFromOptions(vision,options);}
  })();
  try{detector=await modelPromise;return detector;}finally{modelPromise=null;}
}
function stopCamera({silent=false}={}){
  request++;if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}video.pause();video.srcObject=null;landmarks=null;status='demo';cameraState='demo';expression=neutral();target=neutral();lastFrame=-1;framesPerSecond=0;latch=new EmotionLatch();updateUi();updateCharacterState();if(!silent)toast('Kamera o‘chirildi. Demo ko‘rinish qaytdi.');
}
async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){setError('Kamera uchun saytni HTTPS yoki localhost manzilida oching.');return;}
  if(status==='loading'||stream){stopCamera();return;}
  setError();const token=++request;status='loading';cameraState='loading';updateUi();
  try{
    const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false});
    if(token!==request){acquired.getTracks().forEach(track=>track.stop());return;}
    stream=acquired;video.srcObject=stream;await video.play();if(token!==request)return;
    $('overlayTitle').textContent='Mimikangiz bilan tanishamiz…';$('overlayText').textContent='Yuz kuzatuv modeli qurilmangizga yuklanmoqda. Kamera tasviri yuborilmaydi.';
    await initializeDetector();if(token!==request)return;
    status='searching';cameraState='live';lastFrame=-1;lastSeen=0;lastDetect=0;trackedFrames=0;fpsStart=performance.now();
    for(const track of stream.getVideoTracks())track.onended=()=>{if(stream)stopCamera();};
    updateUi();toast('Tayyor! Tabassum qiling yoki ko‘zingizni qisib ko‘ring.');
  }catch(error){if(token!==request)return;stopCamera({silent:true});const message=error.name==='NotAllowedError'?'Kameraga ruxsat berilmadi. Manzil yonidagi kamera sozlamasidan ruxsat bering.':error.name==='NotFoundError'?'Kamera topilmadi. Kamerali qurilmada qayta urinib ko‘ring.':error.name==='NotReadableError'?'Kamerani boshqa dastur ishlatayotgan bo‘lishi mumkin. Uni yoping va qayta urinib ko‘ring.':'Yuz kuzatuvi ishga tushmadi. Internet va WebGL qo‘llab-quvvatlanishini tekshirib, qayta urinib ko‘ring.';setError(message);}
}
$('cameraButton').onclick=startCamera;
$('demoButton').onclick=()=>{stopCamera({silent:true});setError();selected[mode]=collections[mode][0].id;$('sensitivity').value=100;$('sensitivity').oninput();updateCharacterState();toast('Demo ko‘rinish qayta boshlandi.');};
function loop(time){
  const delta=time-lastTime;lastTime=time;
  if(cameraState==='live'&&detector&&video.readyState>=2&&video.currentTime!==lastFrame&&time-lastDetect>=50){
    lastFrame=video.currentTime;lastDetect=time;
    try{
      const result=detector.detectForVideo(video,time);const next=extractExpression(result,Number($('sensitivity').value)/100,$('mirror').checked);
      if(next){target=next;landmarks=result.faceLandmarks[0];lastSeen=time;status='live';}else if(time-lastSeen>300){target=neutral();landmarks=null;status='searching';}
      trackedFrames++;if(time-fpsStart>1000){framesPerSecond=Math.round(trackedFrames*1000/(time-fpsStart));trackedFrames=0;fpsStart=time;}
    }catch{stopCamera({silent:true});setError('Yuz kuzatuvida xato yuz berdi. Kamerani qayta yoqing.');}
  }
  if(status==='demo')expression=demoExpression(time);
  else expression=smooth(expression,target,delta);
  if(status==='live')latch.update(expression,time);if(displayedCharacter!==activeCharacter())updateCharacterState();
  drawScene(g,canvas.width,canvas.height,{mode,character:activeCharacter(),expression,time,background,landmarks,video:stream?video:null,mirror:$('mirror').checked});
  if(time-lastUi>140){lastUi=time;updateUi();$('smileMeter').style.width=expression.smile*100+'%';$('blinkMeter').style.width=Math.max(expression.blinkLeft,expression.blinkRight)*100+'%';$('jawMeter').style.width=expression.jaw*100+'%';}
  requestAnimationFrame(loop);
}
$('snapshotButton').onclick=()=>{
  const snapshot=document.createElement('canvas');snapshot.width=canvas.width;snapshot.height=canvas.height;const c=snapshot.getContext('2d');c.drawImage(canvas,0,0);
  c.fillStyle='#15101b99';c.beginPath();c.roundRect(28,canvas.height-66,310,38,10);c.fill();c.fillStyle='#e8d8f2';c.font='16px sans-serif';c.fillText(`mimika / ${status==='demo'?'DEMO':status==='live'?'JONLI':'YUZ TOPILMADI'} / ${collections[mode].find(item=>item.id===activeCharacter())?.name||mode}`,43,canvas.height-41);
  snapshot.toBlob(blob=>{if(!blob){toast('Surat saqlanmadi. Qayta urinib ko‘ring.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`mimika-${mode}-${activeCharacter()}-${Date.now()}.png`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('Surat PNG formatida saqlandi.');},'image/png');
};
$('fullscreenButton').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('stage').requestFullscreen)await $('stage').requestFullscreen();else toast('Bu brauzer to‘liq ekran rejimini qo‘llamaydi.');}catch{toast('To‘liq ekran rejimini ochib bo‘lmadi.');}};
for(const id of ['helpButton','aboutButton'])$(id).onclick=()=>$('helpDialog').showModal();$('closeHelp').onclick=()=>$('helpDialog').close();
$('helpDialog').addEventListener('click',event=>{if(event.target===$('helpDialog')){const r=event.target.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)event.target.close();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(stream||status==='loading'))stopCamera({silent:true});});
window.addEventListener('pagehide',()=>{stopCamera({silent:true});detector?.close();detector=null;});
onComicReady(()=>{document.querySelectorAll('[data-character]').forEach(button=>{drawThumbnail(button.querySelector('canvas'),button.dataset.character,mode);});});
updateCharacters();updateUi();requestAnimationFrame(loop);
