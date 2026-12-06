const assert=require('node:assert/strict');
const ids=['harbor','quarry','mountain','windmill','town','oasis','snow','twilight'],added=ids.slice(3),key='national-drift/harbor-progress-v1';
module.exports=async function(c){
 const {ev,query,wait,waitGame,call,click,hud,homePage,pause,shot,fs,path,out,url,failures}=c;
 const fixtures=JSON.parse(fs.readFileSync('output/release/eight-maps/legacy-fixtures.json','utf8')),migrations=[];
 const bootBackdropRequests=await query('return [...app.hud.trackBackdrop.requested];');assert.deepEqual(bootBackdropRequests,['harbor','quarry','mountain'],'Large expansion art must not compete with startup resources');
 const state=()=>query(`const p=app.progression;return {available:p.available,selected:p.selectedCar,balance:p.balance,owned:app.homeState().cars.filter(c=>c.owned).map(c=>c.id),library:p.library,loadout:p.loadout,career:p.career,records:Object.fromEntries(['harbor','quarry','mountain'].map(id=>[id,p.trackProgress(id)])),audio:app.audio.volumes,muted:app.audio.muted};`);
 const raw=()=>ev('localStorage.getItem('+JSON.stringify(key)+')');
 const loadFixture=async f=>{
  const source='if(location.origin==='+JSON.stringify(new URL(url).origin)+'){localStorage.clear();for(const[k,v]of Object.entries('+JSON.stringify(f.storage)+'))localStorage.setItem(k,v);}';
  console.log('LOAD FIXTURE '+f.kind);const script=await call('Page.addScriptToEvaluateOnNewDocument',{source});await call('Page.navigate',{url});await waitGame('app.progression?.available&&!document.querySelector("#race-loading")');await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:script.identifier});if(!await query('return !!app.progression.pendingUnlock;'))await homePage('home');
 };
 for(const f of fixtures.rows){
  await loadFixture(f);const after=await state(),before=f.expected;assert(after.available);
  for(const p of ['selected','balance','owned','library','loadout','records','audio','muted'])assert.deepEqual(after[p],before[p],f.kind+' '+p);
  for(const p of ['cars','completed','vehicleWins'])assert.deepEqual(after.career[p],before.career[p],f.kind+' career '+p);
  const expected=before.career.completed.includes('mountain')?[...before.career.tracks,'windmill']:before.career.tracks;assert.deepEqual(after.career.tracks,expected);
  for(const p of ['unseen','pending'])assert.deepEqual(after.career[p].filter(v=>!v.startsWith('track:windmill')),before.career[p]);
  assert.equal(await raw(),f.storage[key]??null,'Loading must not overwrite the original progress bytes');
  assert.equal(await ev('localStorage.getItem("other-app/eight-maps-sentinel")'),'untouched');
  for(const[k,v]of Object.entries(f.storage).filter(([k])=>!k.includes('harbor-progress')))assert.equal(await ev('localStorage.getItem('+JSON.stringify(k)+')'),v,'Unrelated/audio key '+k);
  assert(await query('return !window.DriftVillagePreview&&!window.DriftTownPreview&&!window.DriftOasisPreview&&!window.DriftSnowPreview&&!window.DriftTwilightPreview&&!window.DriftCarTrial&&!window.DriftWeaponTrial;'));
  migrations.push({kind:f.kind,selected:after.selected,balance:after.balance,originalProgressByteIdentical:true,assetsAndAudioPreserved:true,tracks:after.career.tracks});
  console.log('MIGRATED '+f.kind);
 }
 // Fresh-save behavior, real finish/settlement, repeat reward protection, purchase and reload.
 const fresh=fixtures.rows.find(f=>f.kind==='fresh');await loadFixture(fresh);
 const freshOut=path.join(out,'fresh');fs.mkdirSync(freshOut,{recursive:true});await require('./first-win-game-cases.cjs')({...c,out:freshOut});
 const firstWin=JSON.parse(fs.readFileSync(path.join(freshOut,'check.json')));
 // Upgrade a real veteran's three-stage save through each newly unlocked production map.
 const veteran=fixtures.rows.find(f=>f.kind==='veteran');await loadFixture(veteran);
 for(let n=0;n<24&&await query('return !!app.progression.pendingUnlock;');n++){await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');await click('#drift-results [data-result-action=continue]');await pause(300);}await homePage('home');
 const horizontalScroll=await require('./eight-maps-scroll-cases.cjs')(c);
 const rewards=[];
 for(const id of added){
  console.log('PRODUCTION MAP '+id);
  assert(await query('return app.progression.trackUnlocked('+JSON.stringify(id)+');'));
  await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
  await query('app.selectedTrack='+JSON.stringify(id)+';app.draw();return true;');
  await waitGame('app.hud.trackBackdrop.frames.has('+JSON.stringify(id)+')');assert.equal(await query('return app.hud.labels.get("trackSubtitle").string.endsWith("/ 24");'),true);await pause(250);await shot('stage-'+id);
  await hud('confirmTrack');await waitGame('app.track.id==='+JSON.stringify(id)+'&&app.race.phase==="racing"');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(650);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});assert((await query('return app.sim.speed;'))>0);
  const balance=await query('return app.progression.balance;');
  await query('for(const r of app.race.racers){const d=app.track.length-3-r.id*12;r.car.restart(d,r.id%2?2:-2);r.car.completedLaps=app.race.laps-1;r.car.nextGate=0;r.car.time=148;const p=app.track.at(d);r.car.vx=p.tx*15;r.car.vz=p.tz*15;r.car.speed=15;}app.world.sync(app.race.racers,0,true);return true;');
  await waitGame('app.resultFlow.phase==="reward"');const result=await query('const r=app.reward,p=app.progression;return {reward:r,balance:p.balance,track:p.trackProgress(app.track.id)};');assert.equal(result.reward.track,id);assert.equal(result.reward.place,1);assert(result.track.trophyMask&1);assert(result.track.bestTime>0);
  const total=result.reward.finish+result.reward.placing+result.reward.challenge+result.reward.achievementCoins;assert.equal(result.balance,balance+total);
  const again=await query('const r=app.reward,a=app.progression.settle(r.raceId,r.place,app.sim.time,app.track.id);return {same:JSON.stringify(r)===JSON.stringify(a),balance:app.progression.balance};');assert(again.same);assert.equal(again.balance,result.balance);await shot('reward-'+id);
  await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');await click('#drift-results [data-result-action=continue]');
  for(let n=0;n<18&&await query('return !!app.progression.pendingUnlock;');n++){await pause(250);await click('#drift-results [data-result-action=continue]');}
  await waitGame('app.resultFlow.phase==="complete"');await click('#drift-results [data-result-action=garage]');await homePage('garage');await click('.showroom-back');await homePage('home');
  rewards.push({track:id,total,realPhysicsFinish:true,retryIdempotent:true,bestTime:result.track.bestTime});
 }
 const grown=await state();for(const p of ['selected','owned','library','loadout','records','audio','muted'])assert.deepEqual(grown[p],veteran.expected[p]);assert.deepEqual(grown.career.completed,ids);assert.deepEqual(grown.career.tracks,ids);
 const saved=await raw();assert(saved);assert.equal(Object.keys(JSON.parse(saved).courseRecords.best).length,8);
 await call('Page.reload');await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');assert.deepEqual(await state(),grown);assert.equal(await raw(),saved);
 // Repeat all eight scene replacements with the production renderer; return-to-harbor GPU
 // allocations must remain bounded after meshes have warmed up.
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await query('app.tracksOpen=false;app.garageOpen=false;return true;');
 const roots={mountain:'Mountain alpine scenery',windmill:'Golden Windmill Village scenery',town:'Qingshi Riverside Town scenery',oasis:'Red Sand Oasis scenery',snow:'Cedar Lake scenery',twilight:'Twilight City Loop scenery'},tour=[],memory=[];
 for(let round=0;round<2;round++){
  for(const id of ids){
   const result=await query('app.enabled=false;app.switchTrack('+JSON.stringify(id)+');app.raceStartDelay=null;app.world.setVisible(true);app.world.sync(app.race.racers,0,true);app.draw();const root=app.world.world.getChildByName('+JSON.stringify(roots[id]||'Expanded course scenery')+');let max=0;for(const r of root?.getComponentsInChildren("cc.MeshRenderer")||[]){if(!r.mesh)continue;const p=r.mesh.readAttribute(0,"a_position");if(p){if(!Array.from(p).every(Number.isFinite))throw Error("Nonfinite scene");max=Math.max(max,p.length/3);}}return {track:app.track.id,laps:app.track.laps,length:app.track.length,scenery:!!root,maxVertices:max};');assert.equal(result.track,id);assert(result.scenery&&result.maxVertices<65535);await pause(160);if(!round){tour.push(result);await shot('race-'+id);}
  }
  await query('app.switchTrack("harbor");app.raceStartDelay=null;return true;');await pause(500);memory.push(await ev('({...cc.director.root.device.memoryStatus})'));
 }
 for(const k of ['bufferSize','textureSize'])if(Number.isFinite(memory[0][k]))assert(memory[1][k]<=memory[0][k]+1024*1024,'Repeated stage switch growth '+k+' '+JSON.stringify(memory));
 await query('app.enabled=true;app.tracksOpen=true;app.selectedTrack="twilight";app.draw();return true;');await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(350);await shot('eight-maps-phone');
 assert.deepEqual(failures,[]);const proof={url,checkedAt:new Date().toISOString(),release:await ev('document.querySelector("meta[name=national-drift-release]")?.content'),startupMs:c.startupMs,bootBackdropRequests,migrations,freshFirstWin:firstWin,horizontalScroll,productionMapGrowth:rewards,allEightScenes:tour,reloadByteIdentical:true,oldAssetsAndScoresPreserved:true,stageReplacementMemory:memory,phone:[844,390],failures};fs.writeFileSync(path.join(out,'check.json'),JSON.stringify(proof,null,2));for(const file of ['review-alignment-failure.json','failure.png'])fs.rmSync(path.join(out,file),{force:true});console.log(JSON.stringify({url,startupMs:c.startupMs,migrations:migrations.length,newStages:rewards.length,allScenes:tour.length,horizontalScroll:true,oldProgressPreserved:true,reloadByteIdentical:true,failures}));
};
