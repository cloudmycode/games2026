/* Review entry uses its own local save and boots directly onto the village track. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),build=path.join(root,'build/web-windmill-preview');
const boot=`(()=>{
 const prefix='national-drift-windmill-preview-v1/';
 const raw={get:Storage.prototype.getItem,set:Storage.prototype.setItem,remove:Storage.prototype.removeItem};
 const key=k=>String(k).startsWith('national-drift/')?prefix+k:k;
 Storage.prototype.getItem=function(k){return raw.get.call(this,key(k));};
 Storage.prototype.setItem=function(k,v){return raw.set.call(this,key(k),v);};
 Storage.prototype.removeItem=function(k){return raw.remove.call(this,key(k));};
 window.DriftVillagePreview={isolated:true,ready:false};
 const deadline=Date.now()+90000;
 const timer=setInterval(()=>{
  const app=globalThis.cc?.director?.getScene()?.getChildByName('Race Controller')?.getComponent('RacePrototype');
  if(!app?.hud||!app.front?.active){if(Date.now()>deadline)clearInterval(timer);return;}
  clearInterval(timer);
  for(const id of ['harbor','quarry','mountain'])if(!app.progression.career.completed.includes(id))app.progression.settle(app.progression.nextRaceId(),1,100,id);
  while(app.progression.pendingUnlock){if(!app.progression.acknowledgeUnlock())throw Error('Preview save unavailable');}
  app.tutorial.dismiss();
  app.selectedTrack='windmill';app.tracksOpen=true;app.runAction('confirmTrack',false);
  window.DriftVillagePreview.ready=app.track.id==='windmill';
 },100);
})();`;
const html=fs.readFileSync(path.join(build,'index.html'),'utf8').replace(/<title>.*?<\/title>/,'<title>稻香风车村 · 试玩</title>').replace('<head>','<head>\n<script>'+boot+'</script>');
fs.writeFileSync(path.join(build,'windmill-preview.html'),html);
console.log('Village preview: http://127.0.0.1:8776/windmill-preview.html');
