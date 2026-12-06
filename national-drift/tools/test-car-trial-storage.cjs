const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class MemoryStorage{constructor(){this.data=new Map()}getItem(k){return this.data.get(String(k))??null}setItem(k,v){this.data.set(String(k),String(v))}removeItem(k){this.data.delete(String(k))}clear(){this.data.clear()}key(i){return [...this.data.keys()][i]??null}get length(){return this.data.size}}
const normal=new MemoryStorage(),session=new MemoryStorage();normal.setItem('national-drift/harbor-progress-v1','formal-save');normal.setItem('other-app','keep');session.setItem('formal-session','keep');
const events={},window={localStorage:normal,sessionStorage:session,addEventListener:(name,fn)=>{events[name]=fn}};
vm.runInNewContext(fs.readFileSync('tools/car-trial/storage.js','utf8'),{window,Storage:MemoryStorage,console});
assert(window.DriftCarTrial.isolationReady);const prefix=window.DriftCarTrial.namespace;
for(const [scoped,raw]of [[window.localStorage,normal],[window.sessionStorage,session]]){
 assert.equal(scoped.getItem('national-drift/harbor-progress-v1'),null);assert.equal(scoped.length,0);assert.deepEqual(Object.keys(scoped),[]);
 scoped.setItem('national-drift/harbor-progress-v1','trial-save');scoped.direct='value';assert.equal(scoped.direct,'value');assert.equal(scoped.getItem('direct'),'value');assert.equal(raw.getItem(prefix+'direct'),'value');
 assert.equal(scoped.length,2);assert.deepEqual(Object.keys(scoped).sort(),['direct','national-drift/harbor-progress-v1']);assert.equal(scoped.key(99),null);
 delete scoped.direct;assert.equal(scoped.length,1);assert.equal(raw.getItem(prefix+'direct'),null);scoped.clear();assert.equal(scoped.length,0);
}
assert.equal(normal.getItem('national-drift/harbor-progress-v1'),'formal-save');assert.equal(normal.getItem('other-app'),'keep');assert.equal(session.getItem('formal-session'),'keep');
let blocked=false;events.storage({key:'national-drift/audio-profile-v1',stopImmediatePropagation(){blocked=true}});assert(blocked);
fs.mkdirSync('output/car-trial',{recursive:true});fs.writeFileSync('output/car-trial/storage-check.json',JSON.stringify({checkedAt:new Date().toISOString(),localAndSessionIsolated:true,directProperties:true,enumeration:true,deletion:true,scopedClear:true,unrelatedKeysPreserved:true,productionStorageEventsIgnored:true},null,2));
console.log('PASS independent local/session storage: methods, direct properties, enumeration, deletion, scoped clear and unrelated data preservation');
