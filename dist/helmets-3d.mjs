import {headRotationBasis,trackedHelmetFit} from './head-pose.mjs';
import {eyeRedness,smoothEyeRedness} from './reactive-eyes.mjs';

export const modelFiles={spiderman:'spiderman-meshy.glb',ironman:'ironman-helmet.glb'};
export const has3DModel=id=>Object.hasOwn(modelFiles,id);
export const modelUrl=id=>has3DModel(id)?new URL('./assets/3d/'+modelFiles[id]+(id==='spiderman'?'?v=original-mask-2':''),import.meta.url).href:null;
const models=new Map(),listeners=new Set();let bootPromise,THREE,Loader,renderer,scene,camera,active,renderFailure=false;
let currentQuaternion,lastRender=0,lastLiveId='';
export const modelState=id=>renderFailure?'unavailable':models.get(id)?.state||'loading';
export function on3DReady(callback){listeners.add(callback);return()=>listeners.delete(callback);}
const notify=()=>{for(const fn of listeners)fn();};
async function boot(){
  bootPromise??=Promise.all([import('./vendor/three/three.module.js'),import('./vendor/three/loaders/GLTFLoader.js')]).then(([three,module])=>{THREE=three;Loader=module.GLTFLoader;});
  return bootPromise;
}
export function load3DModel(id){
  if(!has3DModel(id))return Promise.resolve(null);
  if(models.has(id))return models.get(id).promise;
  const entry={state:'loading',object:null,promise:null};models.set(id,entry);
  entry.promise=(async()=>{
    try{await boot();const gltf=await new Loader().loadAsync(modelUrl(id));entry.object=gltf.scene;
      entry.redness=0;entry.eyeTime=0;entry.eyeUniform={value:0};
      entry.object.traverse(object=>{
        if(!object.geometry?.getAttribute('_lens_weight'))return;
        const material=object.material;material.metalness=.05;material.roughness=.68;
        material.onBeforeCompile=shader=>{
          shader.uniforms.mimikaRedness=entry.eyeUniform;
          shader.vertexShader='attribute float _lens_weight; varying float vLensWeight;\n'+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLensWeight = _lens_weight;');
          shader.fragmentShader='uniform float mimikaRedness; varying float vLensWeight;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat lensMask = smoothstep(0.25, 0.8, vLensWeight);\nfloat lensRed = lensMask * mimikaRedness;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.003, 0.008), lensRed);');
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(2.8, 0.008, 0.018) * lensRed;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>','#include <colorspace_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.015, 0.035), lensRed * 0.96);');
        };
        material.customProgramCacheKey=()=> 'mimika-reactive-lenses-v1';
      });
      entry.state='ready';notify();return entry.object;}
    catch(error){entry.state='unavailable';console.warn('3D helmet unavailable:',id,error.message);notify();return null;}
  })();return entry.promise;
}
export function preload3DModels(){for(const id of Object.keys(modelFiles))load3DModel(id);}

function prepareRenderer(){
  if(renderer)return;
  renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(1);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,2000);camera.position.set(0,0,1000);
  scene.add(new THREE.HemisphereLight(0xdceaff,0x49334d,2.5));
  for(const [color,intensity,position] of [[0xfff2e3,3.1,[-3,5,7]],[0x9adfff,1.6,[4,1,3]],[0x99caff,2.8,[-3,2,-4]]]){const light=new THREE.DirectionalLight(color,intensity);light.position.set(...position);scene.add(light);}
  currentQuaternion=new THREE.Quaternion();
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();renderFailure=true;notify();});
}

export function draw3DHelmet(g,w,h,id,{landmarks,point,matrix,mirror=true,aspect=4/3,time=0,previewYaw,thumbnail=false,expression={}}={}){
  if(!has3DModel(id))return false;
  const entry=models.get(id);if(!entry){load3DModel(id);return false;}
  if(entry.state!=='ready'||renderFailure)return false;
  try{
    prepareRenderer();
    if(thumbnail)entry.eyeUniform.value=0;
    else{
      const delta=entry.eyeTime?time-entry.eyeTime:33;entry.eyeTime=time;
      entry.redness=smoothEyeRedness(entry.redness,eyeRedness(expression),delta);
      entry.eyeUniform.value=entry.redness;
    }
    if(active!==entry.object){if(active)scene.remove(active);active=entry.object;scene.add(active);lastLiveId='';}
    const ratio=Math.min(1,1024/Math.max(w,h));
    const rw=Math.round(w*ratio),rh=Math.round(h*ratio);
    if(renderer.domElement.width!==rw||renderer.domElement.height!==rh)renderer.setSize(rw,rh,false);
    camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();
    if(landmarks&&point){
      const fit=trackedHelmetFit(landmarks,point),basis=headRotationBasis(landmarks,{matrix,mirror,aspect});if(!fit||!basis)return false;
      const rotation=new THREE.Matrix4().makeBasis(new THREE.Vector3(...basis.slice(0,3)),new THREE.Vector3(...basis.slice(3,6)),new THREE.Vector3(...basis.slice(6,9)));
      const target=new THREE.Quaternion().setFromRotationMatrix(rotation).normalize();
      if(lastLiveId!==id)currentQuaternion.copy(target);else currentQuaternion.slerp(target,1-Math.exp(-Math.min(100,Math.max(1,time-lastRender))/48));
      lastLiveId=id;lastRender=time;active.quaternion.copy(currentQuaternion);active.scale.setScalar(fit.scale);
      const anchor=new THREE.Vector3(0,-.20,.99).multiplyScalar(fit.scale).applyQuaternion(currentQuaternion);
      active.position.set(fit.x-w/2-anchor.x,h/2-fit.y-anchor.y,-anchor.z);
    }else{
      const yaw=previewYaw??(thumbnail?-.28:time/4200);
      active.quaternion.setFromEuler(new THREE.Euler(thumbnail?.03:.06,yaw,0,'YXZ'));
      active.scale.setScalar(Math.min(w*.31,h*(thumbnail?.29:.27)));active.position.set(0,-h*(thumbnail?.01:.035),0);lastLiveId='';
    }
    renderer.render(scene,camera);g.drawImage(renderer.domElement,0,0,w,h);return true;
  }catch(error){renderFailure=true;console.warn('3D renderer unavailable:',error.message);notify();return false;}
}

export function dispose3D(){
  for(const entry of models.values())entry.object?.traverse(object=>{object.geometry?.dispose();if(object.material){for(const material of Array.isArray(object.material)?object.material:[object.material]){material.map?.dispose();material.dispose();}}});
  renderer?.dispose();renderer=null;models.clear();
}
