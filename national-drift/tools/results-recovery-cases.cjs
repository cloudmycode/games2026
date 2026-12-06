module.exports=async function({ev,query,wait,waitGame,click,homePage,pause,shot,call,fs,path,out,url,failures}){
 const assert=require('node:assert/strict');
 const original=await query('return {coins:app.progression.balance,library:app.progression.library};');assert(original.library.owned.rifle>0);
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
 const cycles=[];
 async function endRace(fail=false){
  await query('app.resultFlow.close();app.results.hide();app.front.hide();app.garageOpen=app.equipmentOpen=app.tracksOpen=false;app.switchTrack("harbor");app.race.restart();app.applyVehicle();app.raceId=null;app.reward=null;app.unlockError="";app.race.phase="finished";app.sim.finished=true;app.sim.time=67;app.syncShowroom();app.world.sync(app.race.racers,0,true);if('+fail+'){window.__storage=app.progression.storage;app.progression.storage={getItem:k=>window.__storage.getItem(k),setItem(){throw Error("test write failure");}};}app.finish();return true;');
  await waitGame('app.resultFlow.phase==="result"');await wait('!!DriftRaceResults.state().renderer');await waitGame('app.resultFlow.phase==="reward"');
 }
 const before=await query('return app.progression.balance;');await endRace(true);assert.equal(await query('return app.progression.balance;'),before);await wait('!!document.querySelector("#drift-results [data-result-action=retry]")');assert.equal(await ev('document.querySelector("#drift-results [data-result-action=retry]").textContent.trim()'),'Retry save›');await shot('result-save-retry-en');
 await query('app.progression.storage=window.__storage;return true;');await click('#drift-results [data-result-action=retry]');await waitGame('!!app.reward');await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');const paid=await query('return app.progression.balance;');assert(paid>before);await click('#drift-results [data-result-action=continue]');
 while(await query('return app.resultFlow.phase==="unlock";')){await pause(120);await click('#drift-results [data-result-action=continue]');}await waitGame('app.resultFlow.phase==="complete"');await click('#drift-results .rr-footer [data-result-action=garage]');await homePage('garage');
 const baseNodes=await ev('document.querySelectorAll("canvas").length');await call('HeapProfiler.collectGarbage');const initial=(await call('Runtime.getHeapUsage')).usedSize;
 for(let i=0;i<5;i++){
  await endRace();await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');await click('#drift-results [data-result-action=continue]');while(await query('return app.resultFlow.phase==="unlock";'))await click('#drift-results [data-result-action=continue]');await waitGame('app.resultFlow.phase==="complete"');await pause(300);
  if(i===4){await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(200);assert.equal(await ev('/[\u4e00-\u9fff]/.test(document.querySelector("#drift-results").innerText)'),false);await shot('result-phone-en');}
  await click('#drift-results .rr-footer [data-result-action=garage]');await homePage('garage');assert.equal(await ev('DriftRaceResults.state().renderer'),null);assert.equal(await ev('DriftRaceResults.state().raf'),false);assert.equal(await ev('document.querySelectorAll("canvas").length'),baseNodes);assert.equal(await ev('document.querySelectorAll("#drift-results").length'),1);
  await call('HeapProfiler.collectGarbage');cycles.push((await call('Runtime.getHeapUsage')).usedSize/1048576);
 }
 assert(cycles[4]-cycles[1]<5,JSON.stringify(cycles));assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'results-recovery-check.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),original,saveFailureRetry:true,paidOnceAfterRetry:true,english:true,phone:[844,390],cycles,initialHeapMiB:initial/1048576,allClosedRenderersDisposed:true,stableCanvasCount:baseNodes,failures},null,2));console.log('PASS old-save equipment, failed-save retry, English phone UI and five result cycles with released GPU/RAF/canvas resources and stable heap');
};
