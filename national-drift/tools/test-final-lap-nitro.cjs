const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'temp/final-lap-tests'),ts=require('E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js','assets/scripts/RaceSession.ts','--target','ES2020','--module','commonjs','--outDir',out,'--skipLibCheck']);
const {RaceSession}=require(path.join(out,'RaceSession.js')),{HarborTrack}=require(path.join(out,'HarborTrack.js'));
const idle={steer:0,throttle:false,brake:false};
function approach(r,completed){r.restart();for(const x of r.racers)x.car.restart(r.track.length*.5+x.id*6,2.4);const c=r.player,d=r.track.length-1;c.restart(d,0);c.completedLaps=completed;c.nextGate=0;c.time=60;const p=r.track.at(d);c.vx=p.tx*15;c.vz=p.tz*15;c.speed=15;r.phase='racing';}
for(const id of ['harbor','quarry','mountain']){
 const r=new RaceSession(new HarborTrack(id));assert.equal(r.finalLapElapsed,null);
 if(r.laps>2){approach(r,0);for(let i=0;i<20;i++)r.step(1/60,idle);assert.equal(r.player.completedLaps,1);assert.equal(r.finalLapElapsed,null);}
 approach(r,r.laps-2);for(let i=0;i<20&&r.finalLapElapsed===null;i++)r.step(1/60,idle);assert.equal(r.player.completedLaps,r.laps-1);assert(r.finalLapElapsed!==null);const at=r.finalLapAt;
 r.pause();const frozen=r.finalLapElapsed;r.step(1,idle);assert.equal(r.finalLapElapsed,frozen);r.resume();r.step(.05,idle);assert(r.finalLapElapsed>frozen);assert.equal(r.finalLapAt,at);
 r.player.recover();r.step(.05,idle);assert.equal(r.finalLapAt,at);r.restart();assert.equal(r.finalLapElapsed,null);
}
const practice=new RaceSession(new HarborTrack(),true);approach(practice,0);for(let i=0;i<20;i++)practice.step(1/60,idle);assert.equal(practice.finalLapElapsed,null);
class Mesh {constructor(p,name,v,i){this.name=name;this.limit=v;this.indexLimit=i;this.begin();}begin(){this.vertices=0;this.indices=0;}vertex(x,y,z,a){assert([x,y,z,a].every(Number.isFinite));assert(this.vertices<this.limit);return this.vertices++;}triangle(){this.indices+=3;assert(this.indices<=this.indexLimit);}flush(){}destroy(){}}
class Stub {constructor(){this.shake={offset:{x:0,y:0},reset(){}};}record(){}flush(){}clear(){}breakTrails(){}update(){}reset(){}destroy(){}}
const effectsExports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('assets/scripts/HarborEffects.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:effectsExports,require:n=>({'cc':{},'./EffectMesh':{EffectMesh:Mesh},'./RaceBursts':{RaceBursts:Stub},'./SkidSurface':{SkidSurface:Stub},'./ObstacleEffects':{ObstacleEffects:Stub},'./GunEffects':{GunEffects:Stub}}[n])});
const race=new RaceSession(new HarborTrack()),effects=new effectsExports.HarborEffects({},race.racers,race.track,race.weapons),camera={right:{x:1,y:0,z:0},up:{x:0,y:1,z:0}};effects.recordSkid=()=>{};
const item=race.supplies.items.find(i=>i.kind==='nitro'),ai=race.racers[1];ai.car.x=item.x;ai.car.z=item.z;item.age=1;race.supplies.update(.01,race.racers);assert(ai.car.boost>0);assert.equal(race.player.boost,0);
effects.update(.016,false,camera);assert.equal(effects.jetMesh.vertices,60,'Enemy-only pickup must emit both exhausts');
for(const r of race.racers)r.car.collectNitro();effects.update(.016,false,camera);assert.equal(effects.jetMesh.vertices,300);assert.equal(effects.jetMesh.indices,1200);
ai.car.health=0;effects.update(.016,false,camera);assert.equal(effects.jetMesh.vertices,240);for(const r of race.racers)r.car.boost=0;effects.update(.016,false,camera);assert.equal(effects.jetMesh.vertices,0);assert.equal(effects.jetMesh.indices,0);
race.player.collectNitro();effects.update(.016,false,camera);effects.update(.016,false,camera,true);assert.equal(effects.jetMesh.vertices,0);effects.destroy();
console.log('PASS physical final-lap crossings on all 3 tracks, no early/practice notice, pause/restart, real AI nitro pickup, 5-car jets, destroyed-car exclusion and tail cleanup.');
