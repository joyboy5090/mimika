export const clamp = (value, low=0, high=1) => Math.max(low, Math.min(high, value));
export const neutral = () => ({smile:0,frown:0,jaw:0,blinkLeft:0,blinkRight:0,browUp:0,browDown:0,squint:0,wide:0,pucker:0,roll:0,yaw:0,pitch:0});
export function extractExpression(result, sensitivity=1, mirror=true) {
  if (!result?.faceLandmarks?.[0]?.length) return null;
  const landmarks=result.faceLandmarks[0], scores=Object.fromEntries((result.faceBlendshapes?.[0]?.categories||[]).map(c=>[c.categoryName,c.score]));
  const score=name=>clamp((scores[name]||0)*sensitivity);
  const average=(a,b)=>(score(a)+score(b))/2;
  const left=landmarks[33], right=landmarks[263], nose=landmarks[1];
  const width=Math.max(.01,Math.abs(right.x-left.x));
  return {smile:average('mouthSmileLeft','mouthSmileRight'),frown:average('mouthFrownLeft','mouthFrownRight'),jaw:score('jawOpen'),blinkLeft:score(mirror?'eyeBlinkRight':'eyeBlinkLeft'),blinkRight:score(mirror?'eyeBlinkLeft':'eyeBlinkRight'),browUp:score('browInnerUp'),browDown:average('browDownLeft','browDownRight'),squint:average('eyeSquintLeft','eyeSquintRight'),wide:average('eyeWideLeft','eyeWideRight'),pucker:score('mouthPucker'),roll:Math.atan2(right.y-left.y,right.x-left.x)*(mirror?-1:1),yaw:clamp((nose.x-(left.x+right.x)/2)/width,-.55,.55)*(mirror?-1:1),pitch:clamp((nose.y-(left.y+right.y)/2)/width-.45,-.4,.4)};
}
export function smooth(previous, next, deltaMs=33) {
  const alpha=1-Math.exp(-clamp(deltaMs,0,200)/65);
  return Object.fromEntries(Object.keys(previous).map(key=>[key,previous[key]+((next[key]??previous[key])-previous[key])*alpha]));
}
export function pickEmotion(e) {
  if(e.smile>.34) return 'joy';
  if(e.jaw>.28 && (e.browUp>.18||e.wide>.18)) return 'surprise';
  if(e.browDown>.3 && e.smile<.2) return 'anger';
  if(e.frown>.16 || (e.browUp>.35&&e.smile<.12&&e.jaw<.15)) return 'sadness';
  return 'calm';
}
export function demoExpression(time) {
  const t=time/1000;
  const blink=Math.pow(Math.max(0,Math.cos(t*1.5)),35);
  return {...neutral(),smile:.38+.28*Math.sin(t*.75),jaw:.08+.12*Math.max(0,Math.sin(t*1.8)),blinkLeft:blink,blinkRight:blink,browUp:.12+.12*Math.sin(t*.9),roll:Math.sin(t*.6)*.07,yaw:Math.sin(t*.5)*.12};
}
export function coverGeometry(videoWidth,videoHeight,width,height,mirror=true) {
  const scale=Math.max(width/videoWidth,height/videoHeight),w=videoWidth*scale,h=videoHeight*scale,ox=(width-w)/2,oy=(height-h)/2;
  return {x:ox,y:oy,width:w,height:h,point:p=>({x:mirror?width-(ox+p.x*w):ox+p.x*w,y:oy+p.y*h})};
}
export class EmotionLatch {
  constructor(){this.current='calm';this.candidate='calm';this.since=0;this.changed=0;}
  update(expression,time){const next=pickEmotion(expression);if(next!==this.candidate){this.candidate=next;this.since=time;}if(next!==this.current&&time-this.since>380&&time-this.changed>900){this.current=next;this.changed=time;}return this.current;}
}
