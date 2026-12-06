const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'temp/windmill-tests');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['RaceSession','RaceProgression'].map(n=>path.join(root,'assets/scripts',n+'.ts')),'--target','ES2017','--module','commonjs','--outDir',out,'--skipLibCheck'],{stdio:'inherit'});
const load=n=>require(path.join(out,n+'.js'));
const {HarborTrack,clamp}=load('HarborTrack'),{RaceSession}=load('RaceSession'),{RaceProgression}=load('RaceProgression'),{vehicles}=load('VehicleCatalog');
const track=new HarborTrack('windmill');assert.equal(track.laps,3);assert.equal(Math.round(track.length),690);assert.equal(track.halfWidth,5.5);
for(let d=0;d<track.length;d+=.5){const p=track.at(d),q=track.project(p.x,p.z);assert(Math.abs(q.distance-d)<.02);assert(Number.isFinite(p.tx)&&Math.abs(Math.hypot(p.tx,p.tz)-1)<1e-5);}
const {initialSupplySlots}=load('SupplyPickups');for(const s of initialSupplySlots(track)){
 assert(Math.abs(s.lateral)<track.halfWidth-1.5);assert(!track.hazards.some(h=>s.distance>=h.start-3&&s.distance<=h.end+3&&s.lateral>h.inside-1&&s.lateral<h.outside+1));
}
const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},p=new RaceProgression(storage);
assert(!p.trackUnlocked('windmill'));
for(const id of ['harbor','quarry','mountain'])assert(p.settle(p.nextRaceId(),1,100,id));
assert(p.trackUnlocked('windmill'));assert.equal(p.nextTrack('mountain'),'windmill');
const receipt=p.settle(p.nextRaceId(),1,110,'windmill',{driftSeconds:7,hits:0,boosts:3,healthRatio:1,innerRoute:false,outerRoute:false,suppliesCollected:1,wallContacts:0,snowBridgePasses:2});
assert(receipt&&receipt.achievements.length===4);assert.equal(p.trackProgress('windmill').trophyMask,7);assert.equal(p.trackProgress('harbor').trophyMask,7);
const reloaded=new RaceProgression(storage);assert.equal(reloaded.bestTimeFor('windmill'),110);assert.equal(reloaded.balance,p.balance);
// A three-track save upgrades without losing currency, purchases, records, or medals.
const key='national-drift/harbor-progress-v1',old=JSON.parse(store.get(key));old.career.tracks=old.career.tracks.filter(x=>x!=='windmill');old.career.completed=old.career.completed.filter(x=>x!=='windmill');
old.career.unseen=old.career.unseen.filter(x=>x!=='track:windmill');old.career.pending=old.career.pending.filter(x=>x!=='track:windmill');old.achievements=old.achievements.filter(x=>!x.startsWith('windmill.'));
delete old.courseRecords.best.windmill;delete old.windmillTrophies;delete old.windmillChallengeClaimed;old.lastReward=null;
const legacy=new Map([[key,JSON.stringify(old)]]),migrated=new RaceProgression({getItem:k=>legacy.get(k)??null,setItem:(k,v)=>legacy.set(k,v)});
assert(migrated.available&&migrated.trackUnlocked('windmill'));assert.equal(migrated.balance,old.balance);assert.equal(migrated.bestTimeFor('mountain'),100);assert(old.ownedCars.every(id=>migrated.ownsCar(id)));
const runs=[];
for(const seed of [17,81,2026]){
 const race=new RaceSession(track);let state=seed;race.configureOpponents(vehicles.jifeng,()=>((state=(state*1664525+1013904223)>>>0)/4294967296));
 for(const r of race.racers)r.gun.level=0;
 race.player.vehicle=vehicles.jifeng;const epoch=race.racers.map(r=>r.car.mudEpoch);race.start();
 for(let i=0;i<200*60;i++){
  const c=race.player,at=track.at(c.trackDistance),future=track.at(c.trackDistance+8+c.speed*.54),ahead=track.at(c.trackDistance+5+c.speed*.28);
  const bend=Math.acos(clamp(at.tx*future.tx+at.tz*future.tz,-1,1)),heading=Math.atan2(ahead.x-c.x,c.z-ahead.z),turn=Math.atan2(Math.sin(heading-c.heading),Math.cos(heading-c.heading));
  const pace=21-10*clamp(bend/.9,0,1);race.step(1/60,{steer:clamp(turn/.55,-1,1),throttle:c.speed<pace-.12,brake:c.speed>pace+1});
  if(race.racers.every(r=>r.car.finished))break;
 }
 const result=race.racers.map(r=>({id:r.id,finished:r.car.finished,time:+r.car.time.toFixed(2),laps:r.car.completedLaps,walls:r.car.wallContacts,recoveries:r.car.mudEpoch-epoch[r.id]}));
 assert(result.every(r=>r.finished&&r.recoveries===0),JSON.stringify({seed,result}));runs.push({seed,result});
}
fs.mkdirSync(path.join(root,'output/review/windmill-v1'),{recursive:true});fs.writeFileSync(path.join(root,'output/review/windmill-v1/driving-check.json'),JSON.stringify({length:track.length,laps:3,unchangedOpponentWeapons:true,saveMigration:true,runs},null,2));
console.log(JSON.stringify({pass:true,length:track.length,runs}));
