/* Staged near the finish for a short recording. Never replace car.step or pause AI. */
module.exports=async function({call,ev,query,wait,waitGame,click,pause,chapter,begin,end,shot}){
 const assert=require('node:assert/strict');
 async function hud(action){await wait('!document.querySelector("#checker")?.classList.contains("running")');await waitGame('app.hud.actions.has('+JSON.stringify(action)+')');const p=await query('const b=app.hud.actions.get('+JSON.stringify(action)+'),r=document.querySelector("#GameCanvas").getBoundingClientRect();return {x:r.x+(b.x+b.w/2)/app.hud.width*r.width,y:r.y+(1-(b.y+b.h/2)/app.hud.height)*r.height};');await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]});await pause(35);await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pause(160);}
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await hud('confirmTrack');await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');
 if(await query('return app.tutorial.stage==="welcome";'))await hud('skipTutorial');await waitGame('app.race.phase==="racing"');
 await query('app.resultFlow.close();app.results.hide();app.front.hide();app.garageOpen=app.equipmentOpen=app.tracksOpen=false;app.race.restart();app.applyVehicle();app.raceId=null;app.reward=null;app.race.phase="racing";app.audio.unlock();const distances=[4,5,7,9,10],lanes=[2.5,-2.7,0,-2.7,2.5],speeds=[0,7,7,7,6];for(const r of app.race.racers){const c=r.car,d=app.track.length-distances[r.id],p=app.track.at(d);c.restart(d,lanes[r.id]);c.completedLaps=app.race.laps-1;c.nextGate=0;c.time=70;c.vx=p.tx*speeds[r.id];c.vz=p.tz*speeds[r.id];c.speed=speeds[r.id];r.gun.level=0;r.gun.ammo=0;}app.sim.health=5;app.world.setVisible(true);app.world.resetEffects();app.world.sync(app.race.racers,0,true);app.draw();return true;');
 const snap=()=>query('return {at:Date.now()/1000,phase:app.race.phase,resultPhase:app.resultFlow.phase,cars:app.race.racers.map(r=>({id:r.id,name:r.name,x:r.car.x,z:r.car.z,time:r.car.time,speed:r.car.speed,health:r.car.health,finished:r.car.finished,coasting:r.car.coasting,destroyed:r.car.destroyed,progress:r.car.raceProgress}))};');
 const samples=[];await begin();chapter('终点前实测 · 玩家损毁后比赛继续','正式网页版 / 独立测试存档，将车辆安排在终点前；保留原始 AI 和物理逻辑');
 samples.push(await snap());await pause(250);
 const fired=await query('const r=app.race.racers[4];r.car.heading=Math.atan2(app.sim.x-r.car.x,-(app.sim.z-r.car.z));r.gun.family="rifle";r.gun.level=1;r.gun.ammo=1;r.gun.cooldown=0;return app.race.weapons.fire(r);');assert(fired);
 await waitGame('app.race.phase==="wrecked"');const destroyed=await snap();samples.push(destroyed);
 chapter('玩家爆炸 · 其他赛车继续行驶','真实子弹触发损毁；其他车辆不暂停、不消失，继续驶向终点');
 let firstFinish=false,firstStop=false,allStopped=false;
 const started=Date.now();while(Date.now()-started<6000){
  const s=await snap();samples.push(s);const rivals=s.cars.slice(1);
  if(!firstFinish&&rivals.some(c=>c.finished)){firstFinish=true;chapter('电脑车依次冲线 · 开始滑行减速','冲线车辆保持原车模型，在道路上缓慢减速；后方赛车继续比赛');}
  if(!firstStop&&rivals.some(c=>c.finished&&c.speed===0)){firstStop=true;chapter('冲线车辆减速停稳 · 后车继续前进','已完成比赛的赛车停留在路上；玩家焦黑残骸保留在爆炸位置');}
  if(!allStopped&&rivals.every(c=>c.finished&&c.speed===0)){allStopped=true;chapter('四辆电脑车均已冲线并停稳','比赛未被玩家爆炸打断；结算仍在原赛道展示');await shot('all-rivals-stopped');}
  if(s.phase==='wrecked'&&Date.now()-started>650&&Date.now()-started<1100)await shot('explosion-rivals-moving');
  await pause(130);
 }
 const final=await snap();assert(final.cars[0].destroyed);assert(firstFinish);assert(firstStop);assert(allStopped,'Every surviving rival should finish and stop naturally');
 for(const c of destroyed.cars.slice(1)){
  const run=samples.filter(s=>s.phase==='wrecked').map(s=>s.cars[c.id]);assert(run.some(v=>Math.hypot(v.x-c.x,v.z-c.z)>.5),'rival '+c.id+' did not move during player explosion');
  assert(samples.some(s=>s.cars[c.id].finished&&s.cars[c.id].coasting),'rival '+c.id+' did not coast');
 }
 for(const s of samples.filter(s=>s.cars[0].destroyed)){assert.equal(s.cars[0].x,destroyed.cars[0].x);assert.equal(s.cars[0].z,destroyed.cars[0].z);}
 await end({samples,playerDeathAt:destroyed.at,originalAiAndPhysics:true,allSurvivingRivalsFinishedAndStopped:allStopped,actualProjectileHit:true,fixture:'Disposable save; low-health player and moving rivals arranged on the final approach. Actual live Cocos build, original AI/car.step/finish/coast, one real GunBattle projectile. No deployed files changed.'});
};
