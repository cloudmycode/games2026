/* Keep the real Cocos update loop and every car's original physics enabled. */
module.exports=async function({query,waitGame,click,hud,pause,shot,fs,path,out,url,failures}){
 const assert=require('node:assert/strict'),cases=[];
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await hud('confirmTrack');
 await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');
 if(await query('return app.tutorial.stage==="welcome";'))await hud('skipTutorial');await waitGame('app.race.phase==="racing"');
 const snapshot=()=>query('return {phase:app.race.phase,result:app.resultFlow.active,balance:app.progression.balance,cars:app.race.racers.map(r=>({id:r.id,x:r.car.x,z:r.car.z,time:r.car.time,speed:r.car.speed,health:r.car.health,destroyed:r.car.destroyed,finished:r.car.finished,coasting:r.car.coasting}))};');
 async function fixture(dead,finisher=false){
  await query('app.resultFlow.close();app.results.hide();app.front.hide();app.garageOpen=app.equipmentOpen=app.tracksOpen=false;app.race.restart();app.applyVehicle();app.world.resetEffects();app.world.setVisible(true);app.raceId=null;app.reward=null;app.race.phase="racing";for(const r of app.race.racers){const d=35+r.id*12;r.car.restart(d,r.id%2?2:-2);r.car.time=12;r.gun.level=0;const p=app.track.at(d);r.car.vx=p.tx*10;r.car.vz=p.tz*10;r.car.speed=10;}'+(finisher?'const c=app.race.racers[1].car,d=app.track.length-.8,p=app.track.at(d);c.restart(d,0);c.completedLaps=app.race.laps-1;c.nextGate=0;c.time=12;c.vx=p.tx*12;c.vz=p.tz*12;c.speed=12;':'')+'for(const id of '+JSON.stringify(dead)+'){const c=app.race.racers[id].car;c.health=1;c.damage("bullet",100);}app.world.sync(app.race.racers,0,true);app.draw();return true;');
 }
 function moving(before,after,ids){for(const id of ids){const a=before.cars[id],b=after.cars[id];assert(b.time>a.time+.1,'racer '+id+' time stopped');assert(Math.hypot(b.x-a.x,b.z-a.z)>.5,'racer '+id+' position stopped');}}
 function stopped(before,after,ids){for(const id of ids){const a=before.cars[id],b=after.cars[id];assert.equal(b.health,0);assert.equal(b.time,a.time);assert.equal(b.x,a.x);assert.equal(b.z,a.z);}}
 for(const dead of [[1],[1,2]]){
  await fixture(dead);const before=await snapshot();await pause(800);const after=await snapshot();
  assert.equal(after.phase,'racing');moving(before,after,[0,1,2,3,4].filter(id=>!dead.includes(id)));stopped(before,after,dead);
  await shot(dead.length===1?'enemy-wreck-rivals-moving':'multiple-wrecks-rivals-moving');cases.push({dead,before,after});
 }
 await fixture([0],true);await waitGame('app.race.phase==="wrecked"');const before=await snapshot();await pause(750);const after=await snapshot();
 assert.equal(after.phase,'wrecked');moving(before,after,[2,3,4]);stopped(before,after,[0]);assert(after.cars[1].finished);assert(after.cars[1].coasting);
 await shot('player-wreck-rivals-moving');await pause(250);const coast=await snapshot();assert(Math.hypot(coast.cars[1].x-after.cars[1].x,coast.cars[1].z-after.cars[1].z)>.2);assert(coast.cars[1].speed<after.cars[1].speed);
 await waitGame('app.resultFlow.active&&app.race.phase==="finished"');const resultBefore=await snapshot();await pause(650);const resultAfter=await snapshot();moving(resultBefore,resultAfter,[2,3,4]);stopped(resultBefore,resultAfter,[0]);assert.equal(resultAfter.balance,0);
 await shot('player-wreck-result-rivals-moving');cases.push({dead:[0],before,after,coast,resultBefore,resultAfter});assert.deepEqual(failures,[]);
 fs.writeFileSync(path.join(out,'wreck-continuity-integration-check.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),originalCarPhysics:true,realCocosUpdate:true,cases,enemyWreckDoesNotPause:true,multipleWrecksDoNotPause:true,playerWreckDoesNotPause:true,rivalFinishAndCoastDuringWreck:true,resultBackgroundContinues:true,deadCarsStayStopped:true,failures},null,2));
 console.log('PASS actual Cocos player/enemy/multiple wrecks: survivors keep driving; rival finishes and coasts during player explosion and keeps moving behind results');
};
