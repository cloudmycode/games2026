const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'temp/twilight-tests');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['RaceSession','RaceProgression','TwilightLayout'].map(n=>path.join(root,'assets/scripts',n+'.ts')),'--target','ES2017','--module','commonjs','--outDir',out,'--skipLibCheck'],{stdio:'inherit'});
const load=n=>require(path.join(out,n+'.js')),{HarborTrack,clamp}=load('HarborTrack'),{RaceSession}=load('RaceSession'),{RaceProgression}=load('RaceProgression'),{vehicles}=load('VehicleCatalog');
const track=new HarborTrack('twilight'),previous=new HarborTrack('snow'),bridge=track.cityPass;
assert.equal(track.length,775);assert.equal(track.laps,3);assert.equal(track.halfWidth,previous.halfWidth);assert(bridge);
assert.equal(track.widthAt((bridge.start+bridge.end)/2),4.1);assert.equal(track.widthAt(bridge.start-bridge.transition),5.5);
assert.equal(track.widthAt(bridge.end+bridge.transition),5.5);assert.equal(track.hazards.length,0);
assert(4.1>new HarborTrack('mountain').widthAt(new HarborTrack('mountain').mountain.bridgeStart+2));
for(let d=bridge.start;d<=bridge.end;d++){const p=track.at(d);assert(Math.abs(p.tx)<.015,'Bridge must stay straight');}
const art=load('TwilightLayout').twilightArtLayout(track),counts=art.reduce((v,p)=>(v[p.kind]=(v[p.kind]||0)+1,v),{});
assert(counts.stadium===1&&counts.fountain===1&&counts.viaduct===1&&counts.shop>=20&&counts.arrow>=5,JSON.stringify(counts));
for(const p of art.filter(p=>p.kind==='arrow')){const q=track.project(p.x*track.layoutScale,p.z*track.layoutScale);assert(Math.cos(p.yaw)*q.tx-Math.sin(p.yaw)*q.tz>.94);}
for(const p of load('SupplyPickups').initialSupplySlots(track))assert(p.distance<bridge.start-24||p.distance>bridge.end+14,'Supplies must stay off the alignment corridor');
let separation=Infinity;
for(let a=0;a<track.length;a+=2){const p=track.at(a),q=track.project(p.x,p.z);assert(Math.abs(q.distance-a)<.04);
 for(let b=a+35;b<track.length;b+=2){if(track.length-b+a<35)continue;const q=track.at(b);separation=Math.min(separation,Math.hypot(p.x-q.x,p.z-q.z));}}
assert(separation>track.halfWidth*2+1);
function curvature(t){let total=0,peak=0;for(let d=0;d<t.length;d+=2){const a=t.at(d-2),b=t.at(d+2),k=Math.abs(Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz));total+=k/2;peak=Math.max(peak,k/4);}return {total,peak};}
const before=curvature(previous),after=curvature(track);assert(after.total>before.total*1.005&&after.total<before.total*1.10&&after.peak<before.peak*1.12);
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},progress=new RaceProgression(storage);
assert(!progress.trackUnlocked('twilight'));for(const id of ['harbor','quarry','mountain','windmill','town','oasis','snow'])assert(progress.settle(progress.nextRaceId(),1,100,id));assert(progress.trackUnlocked('twilight'));assert.equal(progress.nextTrack('snow'),'twilight');
const key='national-drift/harbor-progress-v1',old=JSON.parse(map.get(key));old.career.tracks=old.career.tracks.filter(t=>t!=='twilight');old.career.unseen=old.career.unseen.filter(t=>t!=='track:twilight');old.career.pending=old.career.pending.filter(t=>t!=='track:twilight');delete old.courseRecords.best.twilight;delete old.twilightTrophies;delete old.twilightChallengeClaimed;
const legacy=new Map([[key,JSON.stringify(old)]]),migrated=new RaceProgression({getItem:k=>legacy.get(k)??null,setItem:(k,v)=>legacy.set(k,v)});assert(migrated.available&&migrated.trackUnlocked('twilight'));assert.equal(migrated.balance,progress.balance);assert.equal(migrated.bestTimeFor('snow'),100);
const receipt=migrated.settle(migrated.nextRaceId(),1,150,'twilight',{driftSeconds:7,hits:0,boosts:0,healthRatio:1,innerRoute:false,outerRoute:false});assert(receipt&&receipt.achievements.length===4);const balance=migrated.balance;assert.deepEqual(migrated.settle(receipt.raceId,1,150,'twilight'),receipt);assert.equal(migrated.balance,balance);
const runs=[];
for(const seed of [17,81,2026]){
 const race=new RaceSession(track);let state=seed;race.configureOpponents(vehicles.jifeng,()=>((state=(state*1664525+1013904223)>>>0)/4294967296));
 const roster=race.racers.slice(1).map(r=>({car:r.car.vehicle.id,weapon:r.gun.family,level:r.gun.level}));
 for(const r of race.racers)r.gun.level=0;race.player.vehicle=vehicles.jifeng;const epoch=race.racers.map(r=>r.car.mudEpoch),bridgePasses=race.racers.map(()=>0),inside=race.racers.map(()=>false);race.start();
 for(let i=0;i<240*60;i++){
  const c=race.player,at=track.at(c.trackDistance),future=track.at(c.trackDistance+8+c.speed*.54),ahead=track.at(c.trackDistance+5+c.speed*.28),bend=Math.acos(clamp(at.tx*future.tx+at.tz*future.tz,-1,1)),heading=Math.atan2(ahead.x-c.x,c.z-ahead.z),turn=Math.atan2(Math.sin(heading-c.heading),Math.cos(heading-c.heading)),pace=21-10*clamp(bend/.9,0,1);
  race.step(1/60,{steer:clamp(turn/.55,-1,1),throttle:c.speed<pace-.12,brake:c.speed>pace+1});
  for(const r of race.racers){const at=r.car.trackDistance>bridge.start&&r.car.trackDistance<bridge.end;if(at&&!inside[r.id])bridgePasses[r.id]++;inside[r.id]=at;}
  if(race.racers.every(r=>r.car.finished))break;
 }
 const result=race.racers.map(r=>({id:r.id,finished:r.car.finished,time:+r.car.time.toFixed(2),laps:r.car.completedLaps,walls:r.car.wallContacts,recoveries:r.car.mudEpoch-epoch[r.id],bridgePasses:bridgePasses[r.id]}));
 assert(result.every(r=>r.finished&&r.recoveries===0&&r.bridgePasses===3),JSON.stringify({seed,result}));runs.push({seed,roster,result});
}
const {HarborTrack:Previous}=require(path.join(root,'temp/twilight-source-backup/HarborTrack.js'));
for(const id of ['harbor','quarry','mountain','windmill','town','oasis','snow']){const a=new Previous(id),b=new HarborTrack(id);for(const f of ['samples','length','halfWidth','laps','gates','hazards'])assert.deepEqual(a[f],b[f]);for(let d=0;d<a.length;d+=3)assert.equal(a.widthAt(d),b.widthAt(d));}
const proof={length:track.length,laps:track.laps,bridge,separation,curvature:{snow:before,twilight:after},sceneryCounts:counts,legacySavePreserved:true,rewardsIdempotent:true,previousStagesUnchanged:true,runs};fs.writeFileSync(path.join(root,'output/review/twilight-v1/driving-check.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
