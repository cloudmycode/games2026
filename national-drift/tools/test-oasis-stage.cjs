const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'temp/oasis-tests');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['RaceSession','RaceProgression','OasisLayout'].map(n=>path.join(root,'assets/scripts',n+'.ts')),'--target','ES2017','--module','commonjs','--outDir',out,'--skipLibCheck'],{stdio:'inherit'});
const load=n=>require(path.join(out,n+'.js')),{HarborTrack,clamp}=load('HarborTrack'),{RaceSession}=load('RaceSession'),{RaceProgression}=load('RaceProgression'),{vehicles}=load('VehicleCatalog');
const town=new HarborTrack('oasis'),windmill=new HarborTrack('town');
const art=load('OasisLayout').oasisArtLayout(town),arrows=art.filter(p=>p.kind==='arrow');
assert(art.some(p=>p.kind==='station')&&art.filter(p=>p.kind==='palm').length>=20&&arrows.length>=6);
for(const p of arrows){const q=town.project(p.x*town.layoutScale,p.z*town.layoutScale);assert(Math.cos(p.yaw)*q.tx-Math.sin(p.yaw)*q.tz>.95,'Chevron must point in the driving direction');}
assert.equal(town.laps,3);assert.equal(town.length,735);assert.equal(town.halfWidth,windmill.halfWidth);
for(let d=0;d<town.length;d+=.7){const p=town.at(d),q=town.project(p.x,p.z);assert(Math.abs(q.distance-d)<.04);}
let roadSeparation=Infinity;
for(let a=0;a<town.length;a+=2)for(let b=a+35;b<town.length;b+=2){
 const gap=Math.min(b-a,town.length-(b-a));if(gap<35)continue;const p=town.at(a),q=town.at(b);roadSeparation=Math.min(roadSeparation,Math.hypot(p.x-q.x,p.z-q.z));
}
assert(roadSeparation>town.halfWidth*2+1,'Nonadjacent streets must have disjoint road surfaces: '+roadSeparation);
function curvature(t){let total=0,peak=0;for(let d=0;d<t.length;d+=2){const a=t.at(d-2),b=t.at(d+2),k=Math.abs(Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz));total+=k/2;peak=Math.max(peak,k/4);}return {total,peak};}
const before=curvature(windmill),after=curvature(town);assert(after.total>before.total*1.015&&after.total<before.total*1.15);assert(after.peak<before.peak*1.15);
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},p=new RaceProgression(storage);
assert(!p.trackUnlocked('oasis'));for(const id of ['harbor','quarry','mountain','windmill','town'])assert(p.settle(p.nextRaceId(),1,100,id));assert(p.trackUnlocked('oasis'));assert.equal(p.nextTrack('town'),'oasis');
const key='national-drift/harbor-progress-v1',old=JSON.parse(map.get(key));old.career.tracks=old.career.tracks.filter(t=>t!=='oasis');old.career.unseen=old.career.unseen.filter(t=>t!=='track:oasis');old.career.pending=old.career.pending.filter(t=>t!=='track:oasis');delete old.courseRecords.best.oasis;delete old.oasisTrophies;delete old.oasisChallengeClaimed;
const legacy=new Map([[key,JSON.stringify(old)]]),migrated=new RaceProgression({getItem:k=>legacy.get(k)??null,setItem:(k,v)=>legacy.set(k,v)});assert(migrated.available&&migrated.trackUnlocked('oasis'));assert.equal(migrated.balance,p.balance);assert.equal(migrated.bestTimeFor('windmill'),100);
const receipt=migrated.settle(migrated.nextRaceId(),1,135,'oasis',{driftSeconds:7,hits:0,boosts:3,healthRatio:1,innerRoute:false,outerRoute:false,suppliesCollected:1,wallContacts:0,snowBridgePasses:2});assert(receipt&&receipt.achievements.length===4);const balance=migrated.balance;assert.deepEqual(migrated.settle(receipt.raceId,1,135,'oasis'),receipt);assert.equal(migrated.balance,balance);
const runs=[];
for(const seed of [17,81,2026]){
 const race=new RaceSession(town);let state=seed;race.configureOpponents(vehicles.jifeng,()=>((state=(state*1664525+1013904223)>>>0)/4294967296));
 const roster=race.racers.slice(1).map(r=>({car:r.car.vehicle.id,weapon:r.gun.family,level:r.gun.level}));
 for(const r of race.racers)r.gun.level=0;race.player.vehicle=vehicles.jifeng;const epoch=race.racers.map(r=>r.car.mudEpoch);race.start();
 for(let i=0;i<240*60;i++){
  const c=race.player,at=town.at(c.trackDistance),future=town.at(c.trackDistance+8+c.speed*.54),ahead=town.at(c.trackDistance+5+c.speed*.28),bend=Math.acos(clamp(at.tx*future.tx+at.tz*future.tz,-1,1)),heading=Math.atan2(ahead.x-c.x,c.z-ahead.z),turn=Math.atan2(Math.sin(heading-c.heading),Math.cos(heading-c.heading)),pace=21-10*clamp(bend/.9,0,1);
  race.step(1/60,{steer:clamp(turn/.55,-1,1),throttle:c.speed<pace-.12,brake:c.speed>pace+1});if(race.racers.every(r=>r.car.finished))break;
 }
 const result=race.racers.map(r=>({id:r.id,finished:r.car.finished,time:+r.car.time.toFixed(2),laps:r.car.completedLaps,walls:r.car.wallContacts,recoveries:r.car.mudEpoch-epoch[r.id],distance:r.car.trackDistance,gate:r.car.nextGate}));assert(result.every(r=>r.finished&&r.recoveries===0),JSON.stringify({seed,result}));runs.push({seed,roster,result});
}
// The approved four stages retain identical geometry and hazards.
const {HarborTrack:Previous}=require(path.join(root,'temp/oasis-source-backup/HarborTrack.js'));
for(const id of ['harbor','quarry','mountain','windmill','town']){const a=new Previous(id),b=new HarborTrack(id);for(const field of ['samples','length','halfWidth','laps','gates','hazards'])assert.deepEqual(a[field],b[field]);}
const proof={length:town.length,laps:town.laps,roadSeparation,curvature:{town:before,oasis:after},legacySavePreserved:true,rewardsIdempotent:true,previousStagesUnchanged:true,runs};fs.writeFileSync(path.join(root,'output/review/oasis-v1/driving-check.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
