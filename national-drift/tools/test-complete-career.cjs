const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createDriver}=require('./playthrough-driver.cjs'),{goalsFor,nextTrack,shop}=require('./playthrough-plan.cjs');
const dir=path.resolve('temp/playthrough-fixed'),load=n=>require(path.join(dir,n+'.js'));
const {RaceSession}=load('RaceSession'),{RaceProgression}=load('RaceProgression'),{HarborTrack,trackOrder}=load('HarborTrack'),{vehicles}=load('VehicleCatalog'),{carMetrics}=load('EquipmentCatalog'),{newGun}=load('GunBattle');
const seed=+(process.argv[2]??17);let randomState=seed;Math.random=()=>((randomState=(Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296);
const out=path.resolve(process.env.DRIFT_QA_OUTPUT||'output/qa-fixes-20261115');fs.mkdirSync(out,{recursive:true});
class Storage{constructor(){this.map=new Map()}getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,v)}}
const storage=new Storage();let p=new RaceProgression(storage);const rows=[];assert.equal(p.balance,0);assert.equal(p.selectedCar,'derby');
for(let n=0;n<70;n++){
 const purchases=shop(p),track=nextTrack(p,trackOrder);if(!track)break;
 const goals=goalsFor(p,track),r=new RaceSession(new HarborTrack(track)),v=vehicles[p.selectedCar],lib=p.library,unarmed=track==='harbor'&&!p.career.completed.includes('harbor');
 r.configureOpponents(v,Math.random,unarmed,p.career.cars,lib);
 const c=r.player,m=carMetrics(v,lib);c.vehicle=v;c.lateralGrip=m.grip/v.grip;c.maxHealth=c.health=m.health;c.speedModifier=m.speed/3.6-v.topSpeed;c.boostModifier=m.boost/3.6-v.boostSpeed;c.acceleration=1000/60/m.acceleration;c.nitroDuration=m.nitro;c.mudRetention=m.wet;
 const gun=lib.selected.weapon;r.racers[0].gun=unarmed||!gun?newGun(0):newGun(lib.owned[gun],gun);
 const drive=createDriver(r,goals);r.start();let ticks=0,recoveries=0;
 for(;ticks<360*60&&r.phase!=='finished';ticks++){const input=drive(1/60);r.setFiring(input.fire);if(input.nitro)r.activateNitro();if(input.recover){c.recover();recoveries++}r.step(1/60,input)}
 const place=r.standings.findIndex(x=>x.id===0)+1,stats={...r.stats,hits:r.weapons.playerHits,healthRatio:c.health/c.maxHealth},before=p.balance;
 const reward=c.finished?p.settle(p.nextRaceId(),place,c.time,track,stats):null;
 const row={race:n+1,track,car:v.id,goals,finished:c.finished,destroyed:c.destroyed,place,seconds:c.time,elapsedSeconds:ticks/60,recoveries,stats,purchases,earned:p.balance-before,balance:p.balance,reward,tasks:p.completedTaskCount,completed:[...p.career.completed],remaining:p.achievementsFor(track).filter(a=>!a.claimed).map(a=>a.id),challenge:p.trackProgress(track).challengeComplete,trophies:p.trackProgress(track).trophyMask};rows.push(row);
 while(p.pendingUnlock)p.acknowledgeUnlock();p=new RaceProgression(storage);assert(p.available);
 fs.writeFileSync(path.join(out,'complete-career-'+seed+'.json'),JSON.stringify({seed,method:'accelerated source physics; controls only; legal earned purchases; no progress/time/stat injection',allDone:nextTrack(p,trackOrder)===null,rows,save:Object.fromEntries(storage.map)},null,2));
 console.log(JSON.stringify({race:row.race,track,place,finished:row.finished,time:+row.seconds.toFixed(1),tasks:row.tasks,left:row.remaining,challenge:row.challenge}));
}
assert.equal(nextTrack(p,trackOrder),null,'Did not complete all 32 achievements, 8 challenges and 24 cumulative trophies');assert(p.tasksComplete&&p.careerComplete);console.log('PASS full fresh career '+seed+' in '+rows.length+' races / '+(rows.reduce((s,x)=>s+x.elapsedSeconds,0)/60).toFixed(2)+' simulated minutes');
