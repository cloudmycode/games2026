/* Read-only gameplay audit. All saves are disposable and all races use real physics.
 * This is an automated driver, not a human usability study. No finish/stat injection. */
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve('output/qa-fixes-20261115/dry-runs');fs.mkdirSync(out,{recursive:true});
const load=n=>require(path.resolve('temp/playthrough-fixed',n+'.js'));
const {RaceSession}=load('RaceSession'),{HarborTrack,trackOrder,clamp}=load('HarborTrack');
const {RaceProgression,stageRewards,trackChallengeBonus}=load('RaceProgression');
const {vehicles,vehicleTiers,vehiclePerformanceTiers}=load('VehicleCatalog');
const {gearCatalog,carMetrics,defaultLibrary}=load('EquipmentCatalog'),{newGun}=load('GunBattle');
const {achievements}=load('AchievementCatalog');
class Storage{constructor(){this.data=new Map()}getItem(k){return this.data.get(k)??null}setItem(k,v){this.data.set(k,v)}}
const profiles={learning:{pace:.84,reaction:.20,gain:1.65,corner:7},steady:{pace:.94,reaction:.10,gain:1.85,corner:5},precise:{pace:1,reaction:.05,gain:1.95,corner:4}};
function apply(race,id,lib){const c=race.player,v=vehicles[id],m=carMetrics(v,lib);c.vehicle=v;c.lateralGrip=m.grip/v.grip;c.maxHealth=c.health=m.health;c.acceleration=1000/60/m.acceleration;c.speedModifier=m.speed/3.6-v.topSpeed;c.boostModifier=m.boost/3.6-v.boostSpeed;c.nitroDuration=m.nitro;c.mudRetention=m.wet;const w=lib.selected.weapon;race.racers[0].gun=w?newGun(lib.owned[w],w):newGun(0)}
function pilot(race,skill='steady',opts={}){const p=profiles[skill];let next=0,input={steer:0,throttle:false,brake:false},burst=0,cool=0,sign=1;return dt=>{
 next-=dt;if(next>0)return input;next=p.reaction;
 const c=race.player,t=race.track,route=opts.routes?.[c.completedLaps%opts.routes.length]??'main';
 const at=t.at(c.trackDistance,route),far=t.at(c.trackDistance+8+c.speed*.54,route),bend=Math.acos(clamp(at.tx*far.tx+at.tz*far.tz,-1,1));
 let lane=0;
 if(t.fork&&c.trackDistance>t.fork.start-24&&c.trackDistance<t.fork.end+6)lane=opts.bothRoutes&&c.completedLaps%2===1?-3.5:4.4;
 for(const h of t.hazards){const gap=(h.start-c.trackDistance+t.length)%t.length;if((gap<23||c.trackDistance>=h.start&&c.trackDistance<=h.end+2)&&lane>h.inside-1.2&&lane<h.outside+1.2){const choices=[-3.5,0,3.5].filter(l=>t.laneClearance(c.trackDistance+10,l)>1.1&&(l<h.inside-1.2||l>h.outside+1.2));if(choices.length)lane=choices.sort((a,b)=>Math.abs(a-c.trackLateral)-Math.abs(b-c.trackLateral))[0]}}
 const ahead=t.at(c.trackDistance+(t.mountain?5+c.speed*.28:Math.max(5,c.speed*.49)),route);
 if(t.mountain)lane=0;
 const heading=Math.atan2(ahead.x-ahead.tz*lane-c.x,c.z-ahead.z-ahead.tx*lane),turn=Math.atan2(Math.sin(heading-c.heading),Math.cos(heading-c.heading));
 const maximum=c.boost>0?c.vehicle.boostSpeed+c.boostModifier:c.vehicle.topSpeed+c.speedModifier;
 let pace=maximum*p.pace-p.corner*clamp(bend/1.35,0,1);
 if(t.mountain){pace=Math.min(pace,21-10*clamp(bend/.9,0,1));if(route==='main'&&c.trackDistance>t.mountain.start-3&&c.trackDistance<t.mountain.bridgeEnd+3)pace=Math.min(pace,7.2)}
 let brake=c.speed>pace+1||c.speed>13.7&&Math.abs(turn)>.5;
 if(opts.drift&&bend>.10&&bend<.85&&c.speed>8)brake=true;
 input={steer:clamp(t.mountain?turn/.55:turn*p.gain,-1,1),throttle:!brake&&c.speed<pace,brake};
 if(opts.bursts){cool-=p.reaction;if(burst<=0&&cool<=0&&c.speed>12&&race.stats.driftSeconds<7){burst=.65;cool=3.2;sign=Math.abs(input.steer)>.05?Math.sign(input.steer):-sign}if(burst>0){burst-=p.reaction;input={steer:sign*Math.max(.45,Math.abs(input.steer)),throttle:false,brake:true}}}
 if(bend<.18&&c.speed>10)race.activateNitro();
 const target=race.racers.slice(1).some(r=>{const dx=r.car.x-c.x,dz=r.car.z-c.z,forward=dx*Math.sin(c.heading)-dz*Math.cos(c.heading),side=dx*Math.cos(c.heading)+dz*Math.sin(c.heading);return r.car.active&&forward>2&&forward<(race.racers[0].gun.family==='sniper'?24:12)&&Math.abs(side)<1.5});
 const semi=['pistol','revolver','shotgun','sniper','grenade','rocket'].includes(race.racers[0].gun.family);
 race.setFiring(skill!=='learning'&&opts.fire!==false&&(opts.targetedFire?target:true)&&(!semi||Math.floor(c.time*10)%2===0));
 return input;
}}
function run(track,id,lib,skill,seed=17,opts={}){const old=Math.random;let s=seed;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);try{
 const t=new HarborTrack(track),r=new RaceSession(t);r.configureOpponents(vehicles[id],Math.random,!!opts.unarmed,opts.unlocked??[id],lib);apply(r,id,lib);if(opts.unarmed)r.racers[0].gun=newGun(0);
 const aiDriver={racer:r.racers[0],lane:-2.4,thinkIn:0,stalled:0,route:'main',routeLap:-1,waiting:false};
 const drive=opts.aiDriver?dt=>{const semi=['pistol','revolver','shotgun','sniper','grenade','rocket'].includes(r.racers[0].gun.family);r.setFiring(!semi||Math.floor(r.player.time*10)%2===0);return r.driveOpponent(aiDriver,dt)}:pilot(r,skill,opts),epoch=r.player.mudEpoch;r.start();let ticks=0;const cpu=performance.now();
 for(;ticks<300*60&&r.phase!=='finished';ticks++)r.step(1/60,r.phase==='countdown'?{steer:0,throttle:false,brake:false}:drive(1/60));
 const c=r.player;return {track,car:id,skill,seed,finished:c.finished,destroyed:c.destroyed,phase:r.phase,place:r.standings.findIndex(x=>x.id===0)+1,seconds:+c.time.toFixed(3),elapsedSeconds:+(ticks/60).toFixed(3),hp:+c.health.toFixed(2),healthRatio:c.health/c.maxHealth,walls:c.wallContacts,recoveries:c.mudEpoch-epoch,laps:c.completedLaps,distance:c.trackDistance,stats:{...r.stats,hits:r.weapons.playerHits,healthRatio:c.health/c.maxHealth},cpuMs:performance.now()-cpu,ai:r.racers.slice(1).map(x=>({car:x.car.vehicle.id,finished:x.car.finished,destroyed:x.car.destroyed,time:x.car.time,hp:x.car.health}))};
 }finally{Math.random=old}}
const write=(name,obj)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(obj,null,2));
function kit(){const lib=defaultLibrary();for(const [slot,id,n]of [['tires','sport',2],['armor','steel',1],['weapon','rifle',1]]){lib.owned[id]=n;lib.unlocked[id]=true;lib.selected[slot]=id}return lib}
function metadata(){return {checkedAt:new Date().toISOString(),method:'deterministic 60Hz physics; no wall-clock FPS claim; no injected wins or achievement stats',tracks:trackOrder.map(id=>{const t=new HarborTrack(id);return{id,length:t.length,laps:t.laps,totalMetres:t.length*t.laps,halfWidth:t.halfWidth,hazards:t.hazards,challenge:trackChallengeBonus(id),rewards:stageRewards[id],tasks:achievements.filter(a=>a.track===id).map(({reached,...a})=>a)}}),vehicles:vehicleTiers.map(id=>vehicles[id]),gear:gearCatalog.map(x=>({id:x.id,name:x.name,slot:x.slot,price:x.price,upgrades:x.upgrades,condition:x.condition})),taskTotal:achievements.length}}
function campaign(skill,seed,maxRaces=55){const store=new Storage();let p=new RaceProgression(store);const rows=[],purchases=[];let done=false;
 const buy=(id,n)=>{if(!p.library.owned[id]){const res=p.purchaseGear(id);if(res==='bought')purchases.push({race:rows.length,id,action:'buy',balance:p.balance})}while(p.library.owned[id]>0&&p.library.owned[id]<n){if(p.upgradeGear(id)!=='bought')break;purchases.push({race:rows.length,id,action:'upgrade',level:p.library.owned[id],balance:p.balance})}if(p.library.owned[id])p.equipGear(id)};
 while(rows.length<maxRaces&&!done){if(rows.length){buy('sport',3);buy('steel',p.career.completed.length>0?3:1);if(p.career.completed.length)buy('rifle',2);buy('standard',3);if(p.library.owned.sport>=2&&p.library.owned.steel){const current=vehicles[p.selectedCar].topSpeed,candidates=vehicleTiers.filter(id=>p.carUnlocked(id)&&!p.ownsCar(id)&&vehicles[id].topSpeed>current&&vehicles[id].price<=p.balance);candidates.sort((a,b)=>vehicles[b].topSpeed-vehicles[a].topSpeed);if(candidates.length){const id=candidates[0];p.purchaseCar(id);purchases.push({race:rows.length,id,action:'car',balance:p.balance})}}}
 const track=p.suggestedTrack(),row=run(track,p.selectedCar,p.library,skill,seed+rows.length*31,{unarmed:track==='harbor'&&!p.career.completed.includes('harbor'),unlocked:p.career.cars,routes:['main','outer','main']});
 const before=p.balance,reward=row.finished?p.settle(p.nextRaceId(),row.place,row.seconds,track,row.stats):null;
 rows.push({...row,race:rows.length+1,earned:p.balance-before,balance:p.balance,reward,unlockedCars:[...p.career.cars],completed:[...p.career.completed],achievements:achievements.filter(a=>p.achievementsFor(a.track).some(x=>x.id===a.id&&x.claimed)).map(a=>a.id)});
 while(p.pendingUnlock)p.acknowledgeUnlock();p=new RaceProgression(store);if(!p.available)throw Error('Reload failed');done=trackOrder.every(id=>p.career.completed.includes(id));
 write('campaign-'+skill+'-'+seed,{skill,seed,allMaps:done,rows,purchases});
 // Stop repeated physical failures rather than concealing them by awarding progression.
 if(rows.length>=8&&rows.slice(-8).every(x=>x.track===track&&!x.finished))break;
 }
 return{skill,seed,allMaps:done,races:rows.length,raceSeconds:rows.reduce((a,r)=>a+r.elapsedSeconds,0),tasks:rows.at(-1)?.achievements.length??0,completed:[...p.career.completed],balance:p.balance,rows,purchases,save:Object.fromEntries(store.data)};
}
if(require.main===module){const mode=process.argv[2]??'grid';write('catalog',metadata());
 if(mode==='grid'){const rows=[];for(const track of trackOrder)for(const skill of Object.keys(profiles))for(const seed of [17,81,2026]){const row=run(track,'feiyan',kit(),skill,seed,{unlocked:['derby','feiyan'],routes:['main','outer','main']});rows.push(row);write('grid',rows);console.log(JSON.stringify({track,skill,seed,finished:row.finished,place:row.place,time:row.seconds,hp:row.hp,drift:row.stats.driftSeconds}))}}
 if(mode==='campaign'){const all=[];for(const skill of ['precise','steady','learning'])for(const seed of [17,81,2026]){const c=campaign(skill,seed);all.push(c);write('campaigns',all);console.log(JSON.stringify({skill,seed,maps:c.completed.length,races:c.races,seconds:c.raceSeconds,tasks:c.tasks}))}}
 if(mode==='matching'){const rows=[];for(const unlocked of [['derby'],vehicleTiers.slice(0,9),vehicleTiers])for(const seed of [17,81,2026]){const row=run('harbor','derby',kit(),'precise',seed,{unlocked});rows.push({unlockedCount:unlocked.length,...row})}write('matching',rows);console.log(JSON.stringify(rows.map(x=>({unlocked:x.unlockedCount,place:x.place,finished:x.finished,ai:x.ai.map(a=>a.car)}))))}
 if(mode==='targeted'){const rows=[];for(const track of trackOrder)for(const setup of ['survival','drift','ideal'])for(const seed of [17,81,2026]){const lib=defaultLibrary();for(const [slot,id]of [['tires','sport'],['armor','heavy'],['weapon','minigun'],['nitro','light']]){lib.owned[id]=3;lib.unlocked[id]=true;lib.selected[slot]=id}const row=run(track,'feiyan',lib,'precise',seed,{routes:['main','outer','main'],bothRoutes:true,drift:setup==='drift',aiDriver:setup==='ideal'});rows.push({setup,...row});write('targeted',rows);console.log(JSON.stringify({track,setup,seed,finished:row.finished,place:row.place,time:row.seconds,hp:row.hp,drift:row.stats.driftSeconds,mask:row.stats.mountainDriftMask,bridge:row.stats.mountainBridgePasses,route:row.stats.mountainRouteMask}))}}
}
module.exports={run,pilot,kit,load,metadata,campaign,Storage,out,write};
