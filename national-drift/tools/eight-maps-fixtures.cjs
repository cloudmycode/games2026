const assert=require('node:assert/strict');
module.exports=async function(c){
 const {query,ev,call,wait,homePage,fs,path,out,url,failures}=c,rows=[];
 const state=()=>query(`const p=app.progression;return {available:p.available,selected:p.selectedCar,balance:p.balance,owned:app.homeState().cars.filter(c=>c.owned).map(c=>c.id),library:p.library,loadout:p.loadout,career:p.career,records:Object.fromEntries(['harbor','quarry','mountain'].map(id=>[id,p.trackProgress(id)])),audio:app.audio.volumes,muted:app.audio.muted};`);
 const snapshot=()=>ev('Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))');
 const geometry=await query('return Object.fromEntries(Object.entries(app.tracks).map(([id,t])=>[id,Object.fromEntries(["samples","length","halfWidth","laps","gates","hazards"].map(k=>[k,t[k]]))]));');assert.deepEqual(Object.keys(geometry),['harbor','quarry','mountain']);
 for(const kind of ['fresh','partial','veteran']){
  if(kind!=='fresh'){await ev('localStorage.clear();true');await call('Page.reload');await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');}
  if(kind==='partial')await query(`const p=app.progression;for(let n=0;n<5;n++)p.settle(p.nextRaceId(),1,113.5+n,'harbor',app.race.stats);p.settle(p.nextRaceId(),4,171.25,'quarry',app.race.stats);p.purchaseCar('feiyan',false);p.selectCar('feiyan');p.purchaseGear('sport');p.equipGear('sport');app.audio.setVolume('music',.17);app.audio.setVolume('engine',.43);app.audio.toggle();app.tutorial.dismiss();app.applyVehicle();return true;`);
  if(kind==='veteran')await query(`const p=app.progression;for(const id of ['harbor','quarry','mountain'])for(const place of [1,2,3])p.settle(p.nextRaceId(),place,102.5+place*2,id,app.race.stats);for(let n=0;n<90;n++)p.settle(p.nextRaceId(),1,99.5+n,'mountain',app.race.stats);while(p.pendingUnlock)p.acknowledgeUnlock();for(const id of ['feiyan','jifeng','gale','leiting','formula','kart'])p.purchaseCar(id,false);p.selectCar('leiting');for(const id of ['sport','steel','rifle','sniper']){p.purchaseGear(id);p.purchaseGear(id);p.equipGear(id);}app.audio.setVolume('music',.23);app.audio.setVolume('engine',.38);app.audio.setVolume('weapons',.51);app.tutorial.dismiss();app.applyVehicle();return true;`);
  await ev('localStorage.setItem("other-app/eight-maps-sentinel","untouched");true');
  const expected=await state(),storage=await snapshot();assert(expected.available);
  const raw=storage['national-drift/harbor-progress-v1'];if(raw)assert.deepEqual(Object.keys(JSON.parse(raw).courseRecords.best),['harbor','quarry','mountain']);
  rows.push({kind,expected,storage});
 }
 assert.deepEqual(failures,[]);const file=path.join(out,'legacy-fixtures.json');fs.writeFileSync(file,JSON.stringify({createdAt:new Date().toISOString(),sourceUrl:url,source:'Actual previously published runtime in a disposable browser',geometry,rows},null,2));console.log(JSON.stringify({fixtures:rows.map(r=>({kind:r.kind,selected:r.expected.selected,coins:r.expected.balance,unlocked:r.expected.career.tracks})),file}));
};
