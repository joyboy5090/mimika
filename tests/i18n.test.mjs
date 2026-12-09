import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const saved=new Map();
globalThis.localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
const {translations,languages,t,setLanguage,getLanguage}=await import('../dist/i18n.mjs');
const {collections}=await import('../dist/characters.mjs');
test('every translation is present and preserves interpolation parameters',()=>{
 for(const [key,entry] of Object.entries(translations))for(const language of ['ru','en']){
  assert.ok(entry[language]?.trim(),`${language}: ${key}`);
  assert.deepEqual([...entry[language].matchAll(/\{\w+\}/g)].map(m=>m[0]).sort(),[...key.matchAll(/\{\w+\}/g)].map(m=>m[0]).sort());
 }
});
test('all character names and descriptions in every mode have translations',()=>{
 for(const [mode,items] of Object.entries(collections))for(const item of items){
  assert.ok(translations[item.name],item.name);
  if(mode!=='filter'||!item.suit)assert.ok(translations[item.description],item.description);
 }
});
test('language selection persists, interpolates names and safely falls back',()=>{
 for(const language of languages){setLanguage(language);assert.equal(getLanguage(),language);assert.equal(saved.get('mimika-language'),language);assert.ok(!t('Salom, {name}!',{name:'Mimika'}).includes('{name}'));}
 setLanguage('ru');assert.equal(t('KAMERA O‘CHIQ'),'КАМЕРА ВЫКЛЮЧЕНА');
 setLanguage('en');assert.equal(t('KAMERA O‘CHIQ'),'CAMERA OFF');assert.equal(t('Unknown'),'Unknown');
 setLanguage('invalid');assert.equal(getLanguage(),'uz');assert.equal(t('KAMERA O‘CHIQ'),'KAMERA O‘CHIQ');
});
test('camera errors and notifications retain translatable source keys',async()=>{
 const app=await readFile(new URL('../dist/app.mjs',import.meta.url),'utf8');
 for(const match of app.matchAll(/(?:toast|setError)\('([^']+)'\)/g))assert.ok(translations[match[1]],match[1]);
});
