module.exports=async function({ev,query,wait,waitGame,click,hud,homePage,pause,shot,call,fs,path,out,url,failures}){
 const assert=require('node:assert/strict');
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await hud('confirmTrack');await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"');if(await query('return app.tutorial.stage==="welcome";'))await hud('skipTutorial');await waitGame('app.race.phase==="racing"');
 const fixture=async(track='harbor')=>query('app.enabled=false;app.resultFlow.close();app.results.hide();app.front.hide();app.garageOpen=app.equipmentOpen=app.tracksOpen=false;app.switchTrack('+JSON.stringify(track)+');app.race.restart();app.applyVehicle();app.raceId=null;app.reward=null;app.race.phase="racing";for(const r of app.race.racers){r.car.restart(35+r.id*12,r.id%2?2.4:-2.4);r.car.time=12;r.car.vx=r.car.vz=r.car.speed=0;}app.world.resetEffects();app.world.sync(app.race.racers,0,true);app.world.updateEffects(0,false);app.draw();return true;');
 const advance=async seconds=>query('for(let t=0;t<'+seconds+'-.00001;t+=.01)app.world.updateEffects(.01,false);app.hud.setScreenShake(app.world.screenShake.x,app.world.screenShake.y);return true;');
 const state=()=>query('const b=app.world.effects.bursts;return {blasts:b.blasts.map(v=>({id:v.id,age:v.age,count:v.embers.length})),shake:{...b.shake.offset},vertices:[b.cubes.vertices,b.flare.vertices,b.smoke.vertices],rendering:[b.cubes.renderer.enabled,b.flare.renderer.enabled,b.smoke.renderer.enabled]};');
 const scenes=[];
 for(const track of ['harbor','quarry','mountain']){
  await fixture(track);await query('const p=app.track.at(app.sim.trackDistance+8),enemy=app.race.racers[1].car;enemy.x=p.x;enemy.z=p.z;enemy.health=1;enemy.damage("grenade",100);app.world.sync(app.race.racers,0,true);app.world.updateEffects(0,false);return true;');
  const first=await state();assert.equal(first.blasts.length,1);assert.equal(first.blasts[0].count,52);assert(Math.abs(first.shake.x)>.1);assert(first.vertices[1]>0);
  await advance(.3);const flight=await state();assert.equal(flight.vertices[0],52*24);await shot('pixel-'+track+'-flight');
  await advance(1.65);const ground=await state();assert.equal(ground.vertices[0],52*24);await shot('pixel-'+track+'-ground');
  await advance(1.05);const ended=await state();assert.deepEqual(ended.vertices,[0,0,0]);assert.deepEqual(ended.rendering,[false,false,false]);assert.deepEqual(ended.shake,{x:0,y:0});scenes.push({track,flight,ground,cleared:true});
 }
 await fixture();await query('const enemy=app.race.racers[1].car;enemy.x=app.sim.x+28;enemy.z=app.sim.z;enemy.health=1;enemy.damage("grenade",100);app.world.updateEffects(0,false);return true;');const far=await state();assert.equal(far.blasts.length,1);assert.deepEqual(far.shake,{x:0,y:0});
 await fixture();const resources=await query('const b=app.world.effects.bursts;window.__burstMeshes=[b.cubes.mesh,b.flare.mesh,b.smoke.mesh];window.__burstNodes=app.world.world.children.length;return window.__burstNodes;');
 const heap=[];for(let i=0;i<5;i++){
  await query('const b=app.world.effects.bursts;b.reset();for(const r of app.race.racers){r.car.health=1;r.car.damage("grenade",100);}app.world.updateEffects(0,false);return true;');await advance(3);
  assert(await query('const b=app.world.effects.bursts;return [b.cubes.mesh,b.flare.mesh,b.smoke.mesh].every((v,i)=>v===window.__burstMeshes[i])&&app.world.world.children.length===window.__burstNodes;'));
  assert.deepEqual((await state()).vertices,[0,0,0]);await call('HeapProfiler.collectGarbage');heap.push((await call('Runtime.getHeapUsage')).usedSize/1048576);
 }assert(heap[4]-heap[1]<3,JSON.stringify(heap));
 await fixture();await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
 await query('app.sim.health=1;app.sim.damage("grenade",100);app.enabled=true;return true;');await waitGame('app.race.phase==="wrecked"');await pause(100);await shot('pixel-player-live-phone');
 const player=await state();assert.equal(player.blasts[0].id,0);assert.equal(player.blasts[0].count,52);assert.equal(await query('return app.resultFlow.active;'),false);
 await waitGame('app.race.phase==="finished"&&app.resultFlow.active');assert.equal(await query('return app.resultFlow.phase;'),'result');assert.equal(await query('return app.progression.balance;'),0);assert.deepEqual((await state()).shake,{x:0,y:0});
 await waitGame('app.resultFlow.phase==="reward"');await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');await click('#drift-results [data-result-action=continue]');await waitGame('app.resultFlow.phase==="complete"');await click('#drift-results [data-result-action=garage]');await homePage('garage');assert.equal(await ev('DriftRaceResults.state().renderer'),null);
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'pixel-explosion-integration-check.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),scenes,farNoShake:true,playerWreckThenFourSecondResult:true,wreckNoReward:true,phone:[844,390],reusedMeshes:true,nodeCount:resources,heapMiB:heap,failures},null,2));console.log('PASS actual cube meshes on three tracks, flight/ground/clear, near/far shake, live player wreck, retained four-second results, phone and repeated fixed-resource bursts');
};
