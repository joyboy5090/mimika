const fs=require('node:fs'),path=require('node:path');
const project=path.resolve(__dirname,'..'),vendor=path.join(project,'dist/vendor'),sdk=path.join(project,'node_modules/@mediapipe/tasks-vision');
fs.mkdirSync(path.join(vendor,'wasm'),{recursive:true});
for(const name of ['vision_bundle.mjs','LICENSE','NOTICE'])fs.copyFileSync(path.join(sdk,name),path.join(vendor,name));
for(const name of fs.readdirSync(path.join(sdk,'wasm')))fs.copyFileSync(path.join(sdk,'wasm',name),path.join(vendor,'wasm',name));
const crypto=require('node:crypto');const model=fs.readFileSync(path.join(project,'dist/models/face_landmarker.task'));
if(crypto.createHash('sha256').update(model).digest('hex')!=='64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff')throw Error('Face model checksum mismatch');
console.log('Local SDK, WASM and face model verified.');
