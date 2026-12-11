const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=path.join(root,'node_modules/three'),target=path.join(root,'dist/vendor/three');
for(const directory of ['loaders','utils'])fs.mkdirSync(path.join(target,directory),{recursive:true});
for(const name of ['three.module.js','three.core.js'])fs.copyFileSync(path.join(source,'build',name),path.join(target,name));
fs.copyFileSync(path.join(source,'LICENSE'),path.join(target,'LICENSE'));
for(const [from,to] of [['loaders/GLTFLoader.js','loaders/GLTFLoader.js'],['utils/BufferGeometryUtils.js','utils/BufferGeometryUtils.js'],['utils/SkeletonUtils.js','utils/SkeletonUtils.js']]){
  const text=fs.readFileSync(path.join(source,'examples/jsm',from),'utf8').replaceAll("from 'three'","from '../three.module.js'");
  fs.writeFileSync(path.join(target,to),text);
}
console.log('Three.js 0.187.0 and GLTFLoader copied locally.');
