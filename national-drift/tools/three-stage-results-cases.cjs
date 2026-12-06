module.exports=async function(ctx){
 await require('./results-game-cases.cjs')(ctx);
 const {query,wait,waitGame,click,pause,shot,call,ev,fs,path,out,url,failures}=ctx,assert=require('node:assert/strict'),stages=[],modals=[];
 // The complete physical growth route is tested by test-career-growth; here the last metres
 // isolate real finish detection, UI state, paid unlocks and responsive rendering per stage.
 for(const track of ['quarry','mountain']){
  await query('app.resultFlow.close();app.results.hide();app.front.hide();app.garageOpen=app.equipmentOpen=app.tracksOpen=false;app.switchTrack('+JSON.stringify(track)+');app.race.restart();app.applyVehicle();app.world.resetEffects();app.world.setVisible(true);app.raceId=null;app.reward=null;app.unlockError="";app.raceStartDelay=null;app.tutorial.dismiss();app.clearControls();app.race.phase="racing";for(const r of app.race.racers){const d=app.track.length-3-r.id*8;r.car.restart(d,r.id%2?2.4:-2.4);r.car.completedLaps=app.race.laps-1;r.car.nextGate=0;r.car.time=90;}const p=app.track.at(app.sim.trackDistance);app.sim.vx=p.tx*15;app.sim.vz=p.tz*15;app.sim.speed=15;app.world.sync(app.race.racers,0,true);app.draw();return true;');
  await waitGame('app.resultFlow.active&&app.resultFlow.phase==="result"');await pause(750);
  assert(await ev('DriftRaceResults.state().fireworksVisible>0'));await shot(track+'-victory-fireworks-phone');
  await pause(1700);assert(await ev('DriftRaceResults.state().fireworksVisible>0'),'Fireworks must remain visible late in the reveal');
  await waitGame('app.resultFlow.phase==="reward"');await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');
  const state=await query('return {track:app.track.id,place:app.reward.place,balance:app.progression.balance,reward:app.reward,career:app.progression.career};');stages.push(state);assert.equal(state.place,1);
  await click('#drift-results [data-result-action=continue]');
  while(await query('return app.resultFlow.phase==="unlock";')){
   await pause(250);const modal=await ev('(()=>{const m=document.querySelector("#drift-results .rr-modal"),b=m.getBoundingClientRect(),r=document.querySelector("#drift-results .rr-modal-layer"),i=m.querySelector(".rr-modal-inner");return {kind:r.dataset.unlockKind,width:b.width,height:b.height,top:b.top,bottom:b.bottom,left:b.left,right:b.right,overflow:i.scrollWidth-i.clientWidth,text:i.innerText};})()');
   assert(modal.width<=560.5&&modal.bottom<=391&&modal.top>=0&&modal.overflow<3,JSON.stringify(modal));modals.push(modal);await shot(track+'-unlock-'+modal.kind+'-phone');await click('#drift-results [data-result-action=continue]');
  }
 }
 assert(await query('return app.progression.carUnlocked("gale")&&!app.progression.ownsCar("gale");'));
 await click('#drift-results .rr-footer [data-result-action=garage]');await ctx.homePage('garage');assert.equal(await ev('DriftRaceResults.state().fireworksVisible'),0);assert.equal(await ev('DriftRaceResults.state().raf'),false);
 await call('HeapProfiler.collectGarbage');const memory=await call('Runtime.getHeapUsage');
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'three-stage-results-check.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),stages,modals,fireworksAboveRanking:true,lateFireworks:true,unlockMaxWidth:560,phone:[844,390],galePurchaseQualificationOnly:true,closedCelebrationStopped:true,heapMiB:memory.usedSize/1048576,failures},null,2));console.log('PASS all result outcomes and three stages, foreground victory fireworks, delayed rewards, narrower equal unlocks, phone bounds and paid GALE qualification');
};
