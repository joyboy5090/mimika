import {has3DModel,modelState,modelUrl,on3DReady,load3DModel,dispose3D} from './helmets-3d.mjs?v=captain-mouth-1';
import {isClosedMask} from './full-head-mask.mjs?v=captain-mouth-1';
import {onSuppliedReady,preloadSuppliedArt,suppliedArt} from './supplied-art.mjs';
import {t,getLanguage,setLanguage,bindStaticTranslations} from './i18n.mjs';
import {neutral,extractExpression,smooth,demoExpression,EmotionLatch} from './face-core.mjs';
import {collections,drawScene,drawThumbnail} from './characters.mjs?v=captain-mouth-1';
import {onComicReady,comicRegions} from './comic-art.mjs?v=captain-mouth-1';
const $=id=>document.getElementById(id), canvas=$('scene'), g=canvas.getContext('2d'), video=$('video');
const selected={avatar:'spiderman',filter:'spiderman',emotion:'joy'};
let mode='avatar',background='violet',status='demo',stream=null,detector=null,modelPromise=null,request=0,lastFrame=-1,lastDetect=0,lastTime=performance.now(),lastSeen=0,lastUi=0,trackedFrames=0,fpsStart=0,framesPerSecond=0,landmarks=null,expression=neutral(),target=neutral(),toastTimer;
let latch=new EmotionLatch(),cameraState='demo';
let displayedCharacter='',errorKey='',toastKey='',facialMatrix=null;
let previewRedEyes=false,previewBlink=false;
const setText=(id,text)=>{const element=$(id);if(element.textContent!==text)element.textContent=text;};
const expressionNames=()=>({joy:t('☺ Tabassum'),anger:t('♨ Qosh chimirish'),sadness:t('☂ Mayin ifoda'),surprise:t('✦ Hayrat ifodasi'),calm:t('◉ Tabiiy ifoda')});
function toast(message){toastKey=message;$('toast').textContent=t(message);$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4000);}
function setError(message=''){errorKey=message;$('cameraError').hidden=!message;$('cameraError').textContent=t(message);}
function activeCharacter(){return mode==='emotion'&&$('autoEmotion').checked&&status==='live'?latch.current:selected[mode];}
function updateCharacters(){
  $('characters').replaceChildren();
  for(const character of collections[mode]){
    const b=document.createElement('button');b.className='character'+(character.suit?' superhero':'')+(suppliedArt[character.id]?' supplied':comicRegions[character.id]?' comic':'');b.dataset.character=character.id;if(mode==='filter'&&has3DModel(character.id))b.classList.add('model-3d');b.setAttribute('aria-label',t(character.name));
    const thumb=document.createElement('canvas');thumb.width=144;thumb.height=132;thumb.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.textContent=t(character.name);b.append(thumb,label);
    b.onclick=()=>{selected[mode]=character.id;if(mode==='emotion')$('autoEmotion').checked=false;updateCharacterState();};$('characters').append(b);
    try{drawThumbnail(thumb,character.id,mode);}catch{console.warn('Thumbnail preview unavailable:',character.id);}
  }
  $('pickerTitle').textContent=mode==='filter'?t('Filtringizni tanlang'):mode==='emotion'?t('Emotsiya qahramonlari'):t('Qahramoningizni tanlang');
  $('characterCount').textContent=collections[mode].length+' '+t('OBRAZ');$('autoRow').hidden=mode!=='emotion';$('backgroundSetting').hidden=mode==='filter';
  $('modeNote').textContent={avatar:t('Har bir tabassum — yangi harakat.'),filter:t('Sizning yuzingiz. Yangi bir obraz.'),emotion:t('Mimika o‘zgaradi. Qahramon ham.')}[mode];
  updateCharacterState();
}
function updateCharacterState(){const id=activeCharacter(),character=collections[mode].find(c=>c.id===id)||collections[mode][0];
  displayedCharacter=id;
  document.querySelectorAll('[data-character]').forEach(b=>{b.classList.toggle('selected',b.dataset.character===id);b.setAttribute('aria-pressed',String(b.dataset.character===id));});
  $('characterDescription').textContent=characterDescription(character);$('characterTitle').textContent=mode==='filter'?t(character.name):t('Salom, {name}!',{name:t(character.name)});
  $('stageKicker').textContent={avatar:t('SIZNING VIRTUAL QAHRAMONINGIZ'),filter:t('YUZINGIZGA MOS JONLI FILTR'),emotion:t('MIMIKANGIZDAN ILHOMLANGAN OBRAZ')}[mode];update3DControls();
}
function setMode(next){mode=next;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));});updateCharacters();updateUi();}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
document.querySelectorAll('[data-background]').forEach(b=>b.onclick=()=>{background=b.dataset.background;document.querySelectorAll('[data-background]').forEach(button=>{button.classList.toggle('active',button===b);button.setAttribute('aria-pressed',String(button===b));});});
$('sensitivity').oninput=()=>{$('sensitivityValue').textContent=new Intl.NumberFormat(getLanguage(),{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number($('sensitivity').value)/100)+'×';};
$('autoEmotion').onchange=updateCharacterState;
$('mirror').onchange=()=>{video.style.transform=$('mirror').checked?'scaleX(-1)':'none';};
function updateUi(){
  const live=status==='live',lost=status==='searching',loading=status==='loading';
  setText('statusLabel',loading?t('Yuz kuzatuvi yuklanmoqda…'):live?t('Yuz kuzatilmoqda'):lost?t('Kamera yoqilgan · yuz qidirilmoqda'):t('Demo ko‘rinish'));
  $('statusDot').className='status-dot'+(live?' live':lost||loading?' waiting':'');
  setText('fps',live||lost?`${framesPerSecond} FPS · ${t('JONLI')}`:loading?t('TAYYORLANMOQDA'):t('KAMERA O‘CHIQ'));
  setText('sceneTag',live?t('JONLI · YUZ KUZATUVI'):lost?t('YUZINGIZNI KAMERAGA TUTING'):loading?t('MODEL YUKLANMOQDA'):t('DEMO · MIMIKA NAMUNASI'));
  $('cameraInset').hidden=!stream||mode==='filter';
  setText('trackingText',live?t('Ko‘z, og‘iz va bosh harakati kuzatilmoqda'):lost?t('Yorug‘ joyda yuzingizni kameraga to‘g‘ri tuting'):loading?t('Model tayyorlanmoqda'):t('Haqiqiy yuz kuzatuvi uchun kamerani yoqing'));
  setText('meterHint',live?t('Jonli yuz harakati'):lost?t('Yuz topilmadi · ko‘rsatkichlar kutmoqda'):loading?t('Yuz kuzatuvi tayyorlanmoqda'):t('Demo qiymatlar · kamerani yoqib o‘zingiz sinang'));
  setText('expressionLabel',live?(expressionNames()[latch.current]||expressionNames().calm):lost?t('◌ Yuz topilmadi'):loading?t('◌ Tayyorlanmoqda'):t('☺ Demo animatsiya'));
  $('cameraButton').classList.toggle('running',!!stream||loading);setText('cameraButton',loading?t('Yuklashni bekor qilish'):stream?t('◉ Kamerani o‘chirish'):t('◉ Kamerani yoqish'));
  $('stageOverlay').hidden=!loading;$('snapshotButton').disabled=loading;
  setText('snapshotButton',status==='demo'?t('▣ Demo suratni saqlash'):t('▣ Surat saqlash'));update3DControls();
}
async function initializeDetector(){
  if(detector)return detector;if(modelPromise)return modelPromise;
  modelPromise=(async()=>{
    const {FilesetResolver,FaceLandmarker}=await import('./vendor/vision_bundle.mjs');
    const vision=await FilesetResolver.forVisionTasks(new URL('./vendor/wasm/',import.meta.url).href);
    const options={baseOptions:{modelAssetPath:new URL('./models/face_landmarker.task',import.meta.url).href,delegate:'GPU'},runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,minTrackingConfidence:.5};
    try{return await FaceLandmarker.createFromOptions(vision,options);}catch{options.baseOptions.delegate='CPU';return await FaceLandmarker.createFromOptions(vision,options);}
  })();
  try{detector=await modelPromise;return detector;}finally{modelPromise=null;}
}
function stopCamera({silent=false}={}){
  request++;if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}video.pause();video.srcObject=null;landmarks=null;facialMatrix=null;status='demo';cameraState='demo';expression=neutral();target=neutral();lastFrame=-1;framesPerSecond=0;latch=new EmotionLatch();updateUi();updateCharacterState();if(!silent)toast('Kamera o‘chirildi. Demo ko‘rinish qaytdi.');
}
async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){setError('Kamera uchun saytni HTTPS yoki localhost manzilida oching.');return;}
  if(status==='loading'||stream){stopCamera();return;}
  setError();const token=++request;status='loading';cameraState='loading';updateUi();
  try{
    const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false});
    if(token!==request){acquired.getTracks().forEach(track=>track.stop());return;}
    stream=acquired;video.srcObject=stream;await video.play();if(token!==request)return;
    $('overlayTitle').textContent=t('Mimikangiz bilan tanishamiz…');$('overlayText').textContent=t('Yuz kuzatuv modeli qurilmangizga yuklanmoqda. Kamera tasviri yuborilmaydi.');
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
      if(next){target=next;landmarks=result.faceLandmarks[0];facialMatrix=result.facialTransformationMatrixes?.[0]?.data??null;lastSeen=time;status='live';}else if(time-lastSeen>300){target=neutral();landmarks=null;facialMatrix=null;status='searching';}
      trackedFrames++;if(time-fpsStart>1000){framesPerSecond=Math.round(trackedFrames*1000/(time-fpsStart));trackedFrames=0;fpsStart=time;}
    }catch{stopCamera({silent:true});setError('Yuz kuzatuvida xato yuz berdi. Kamerani qayta yoqing.');}
  }
  if(status==='demo')expression=demoExpression(time);
  else expression=smooth(expression,target,delta);
  if(status==='live')latch.update(expression,time);if(displayedCharacter!==activeCharacter())updateCharacterState();
  const previewEyes=!stream&&mode==='filter'&&activeCharacter()==='spiderman';
  let shownExpression=previewEyes&&previewRedEyes?{...expression,browDown:1,squint:1,smile:0}:expression;
  if(previewEyes&&previewBlink)shownExpression={...shownExpression,blinkLeft:1,blinkRight:1};
  drawScene(g,canvas.width,canvas.height,{mode,character:activeCharacter(),expression:shownExpression,time,background,landmarks,video:stream?video:null,mirror:$('mirror').checked,matrix:facialMatrix,previewYaw:$('autoRotate3D').checked?undefined:Number($('modelRotation').value)*Math.PI/180});
  if(time-lastUi>140){lastUi=time;updateUi();$('smileMeter').style.width=expression.smile*100+'%';$('blinkMeter').style.width=Math.max(expression.blinkLeft,expression.blinkRight)*100+'%';$('jawMeter').style.width=expression.jaw*100+'%';}
  requestAnimationFrame(loop);
}
$('snapshotButton').onclick=()=>{
  const snapshot=document.createElement('canvas');snapshot.width=canvas.width;snapshot.height=canvas.height;const c=snapshot.getContext('2d');c.drawImage(canvas,0,0);
  c.fillStyle='#15101b99';c.beginPath();c.roundRect(28,canvas.height-66,Math.min(canvas.width-56,700),38,10);c.fill();c.fillStyle='#e8d8f2';c.font='16px sans-serif';c.fillText(`mimika / ${status==='demo'?'DEMO':status==='live'?t('JONLI'):t('YUZ TOPILMADI')} / ${t(collections[mode].find(item=>item.id===activeCharacter())?.name||mode)}`,43,canvas.height-41);
  snapshot.toBlob(blob=>{if(!blob){toast('Surat saqlanmadi. Qayta urinib ko‘ring.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`mimika-${mode}-${activeCharacter()}-${Date.now()}.png`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('Surat PNG formatida saqlandi.');},'image/png');
};
$('fullscreenButton').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('stage').requestFullscreen)await $('stage').requestFullscreen();else toast('Bu brauzer to‘liq ekran rejimini qo‘llamaydi.');}catch{toast('To‘liq ekran rejimini ochib bo‘lmadi.');}};
for(const id of ['helpButton','aboutButton'])$(id).onclick=()=>$('helpDialog').showModal();$('closeHelp').onclick=()=>$('helpDialog').close();
$('helpDialog').addEventListener('click',event=>{if(event.target===$('helpDialog')){const r=event.target.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)event.target.close();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(stream||status==='loading'))stopCamera({silent:true});});
window.addEventListener('pagehide',()=>{stopCamera({silent:true});detector?.close();detector=null;dispose3D();});
onSuppliedReady(()=>{document.querySelectorAll('[data-character]').forEach(button=>drawThumbnail(button.querySelector('canvas'),button.dataset.character,mode));});
preloadSuppliedArt();
onComicReady(()=>{document.querySelectorAll('[data-character]').forEach(button=>{drawThumbnail(button.querySelector('canvas'),button.dataset.character,mode);});});

function characterDescription(character){
 if(mode==='filter'&&character.id==='spiderman')return t('Meshy 3D niqobi. Qosh chimirganda ko‘zlari qizaradi, yuz bo‘shashganda oq rangga qaytadi.');
 if(mode==='filter'&&character.id==='captain')return t('Meshy 3D Captain America dubulg‘asi. Bosh burilishiga ergashadi; ko‘z va og‘iz qismlari ochiq.');
 if(mode==='filter'&&character.id==='ironman')return t('Iron Man 3D old niqobi. Orqasi ochiq, ko‘z va og‘iz yopiq. Bosh harakatiga ergashadi.');
 if(mode==='filter'&&character.id==='batman')return t('Batman 3D old niqobi. Orqasi, ko‘z va og‘iz qismlari ochiq. Bosh harakatiga ergashadi.');
 if(mode==='filter'&&has3DModel(character.id))return t('Haqiqiy 3D dubulg‘a: yon, quloq va orqa qismlari yopiq. Bosh burilishiga mos aylanadi.');
 if(mode==='filter'&&(suppliedArt[character.id]||character.id==='ironman_neon'))return t(isClosedMask(character.id)?'Yopiq niqob bosh va soch qismini qoplaydi. Haqiqiy ko‘z va og‘iz ko‘rsatilmaydi.':'Niqob bosh va soch qismini qoplaydi; bosh harakatiga mos ergashadi.');
 if(mode==='filter'&&character.suit)return t('{name} niqobi yuzingizga mos joylashib, bosh va ko‘z harakatiga ergashadi.',{name:t(character.name)});
 return t(character.description);
}

function update3DControls(){
 const id=activeCharacter(),visible=mode==='filter'&&has3DModel(id);$('modelControls').hidden=!visible;if(!visible)return;
 load3DModel(id);const state=modelState(id),live=!!stream||status==='loading';
 setText('modelStatus',state==='ready'?t(id==='ironman'||id==='batman'?'3D model tayyor · orqasi ochiq old niqob':'3D model tayyor · Meshy niqobi'):state==='unavailable'?t('3D ochilmadi · 2D niqob ishlayapti'):t('3D model yuklanmoqda…'));
 $('modelControls').dataset.state=state;$('modelRotation').disabled=live;$('autoRotate3D').disabled=live;
 $('eyeEffectControls').hidden=id!=='spiderman';$('testRedEyes').disabled=live;
 $('testBlink').disabled=live;$('testBlink').setAttribute('aria-pressed',String(previewBlink));
 setText('testBlink',t(previewBlink?'Ko‘zlarni ochish':'Ko‘z yumishni sinash'));
 $('testRedEyes').setAttribute('aria-pressed',String(previewRedEyes));
 setText('testRedEyes',t(previewRedEyes?'Oq ko‘zlarga qaytish':'Qizil ko‘zlarni sinash'));
 setText('modelRotationValue',$('autoRotate3D').checked?t('Avtomatik'):Number($('modelRotation').value)+'°');
 setText('modelHint',live?t('Boshni yon tomonga sekin buring. Yuz aniqlanib turganda 3D kuzatuv ishlaydi.'):t('Kamerasiz 360° ko‘ring. Slayder bilan yon va orqa qismini tekshiring.'));
 $('modelDownload').href=modelUrl(id);$('modelDownload').download=id+'-helmet.glb';
}
$('modelRotation').oninput=()=>{$('autoRotate3D').checked=false;update3DControls();};$('autoRotate3D').onchange=update3DControls;
$('testRedEyes').onclick=()=>{previewRedEyes=!previewRedEyes;update3DControls();};
$('testBlink').onclick=()=>{previewBlink=!previewBlink;update3DControls();};
on3DReady(()=>{update3DControls();if(mode==='filter')document.querySelectorAll('[data-character]').forEach(button=>drawThumbnail(button.querySelector('canvas'),button.dataset.character,mode));});

const translateStatic=bindStaticTranslations();
function applyLanguage(){
 translateStatic();document.documentElement.lang=getLanguage();
 document.title=t('Mimika — yuzingiz sahnada');
 document.querySelector('meta[name="description"]').content=t('Mimika — kamerangizdan jonli avatar, AR yuz filtrlari va emotsiya qahramonlari. Barchasi brauzeringizda.');
 $('languageSelect').value=getLanguage();
 $('cameraError').textContent=t(errorKey);$('toast').textContent=t(toastKey);
 $('overlayTitle').textContent=t('Mimikangiz bilan tanishamiz…');$('overlayText').textContent=t('Yuz kuzatuv modeli qurilmangizga yuklanmoqda. Kamera tasviri yuborilmaydi.');
 $('sensitivity').oninput();updateCharacters();updateUi();
}
$('languageSelect').onchange=event=>{setLanguage(event.target.value);applyLanguage();};
applyLanguage();
requestAnimationFrame(loop);
