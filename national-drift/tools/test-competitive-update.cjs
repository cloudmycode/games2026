const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process'),root=path.resolve(__dirname,'..'),out=path.join(root,'temp/competitive-tests');
const tsc='E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js';
execFileSync(process.execPath,[tsc,...['RaceSession','RaceProgression','FirstCourseHints'].map(n=>path.join(root,'assets/scripts',n+'.ts')),'--target','ES2017','--module','commonjs','--outDir',out,'--skipLibCheck']);
const load=n=>require(path.join(out,n+'.js')),{HarborTrack}=load('HarborTrack'),{DrivingSimulation}=load('DrivingSimulation'),{SupplyPickups}=load('SupplyPickups'),{newGun}=load('GunBattle'),{RaceSession}=load('RaceSession'),{vehicles}=load('VehicleCatalog'),{firstCourseHint}=load('FirstCourseHints');
for(const id of ['harbor','quarry','mountain']){
 const track=new HarborTrack(id),s=new SupplyPickups(track);assert.equal(s.items.length,id==='mountain'?8:6);assert.equal(s.items.filter(i=>i.kind==='nitro').length,2);
 const original=s.items.map(i=>({...i}));s.items.length=0;for(let i=0;i<10000;i++)s.update(.1,[]);assert.equal(s.items.length,0);
 s.restart();assert.deepEqual(s.items,original);for(const item of s.items){assert(track.laneClearance(item.distance,item.lateral,item.route)>1.1);if(id==='mountain'&&item.route==='main')assert(item.distance<track.mountain.bridgeStart||item.distance>track.mountain.bridgeEnd);}
 const p={id:0,car:new DrivingSimulation(track),gun:newGun()},ai={id:1,car:new DrivingSimulation(track),gun:newGun()};
 const item=s.items.find(i=>i.kind==='nitro');Object.assign(p.car,{x:item.x,z:item.z,energy:45});ai.car.x=999;
 s.update(.5,[p,ai]);assert.equal(p.car.boost,2);assert.equal(p.car.energy,45);assert(p.car.speed>=2.9);assert.equal(s.playerNitroCollected,1);assert.equal(s.items.length,original.length-1);
 const other=s.items.find(i=>i.kind==='nitro');Object.assign(ai.car,{x:other.x,z:other.z});p.car.x=999;s.update(.5,[p,ai]);assert.equal(ai.car.boost,2);assert.equal(s.playerNitroCollected,1);
 ai.car.boost=4;ai.car.collectNitro();assert.equal(ai.car.boost,4);assert(ai.car.speed<=ai.car.vehicle.boostSpeed+.001);
 ai.car.reversing=true;assert(!ai.car.collectNitro());ai.car.reversing=false;ai.car.health=0;assert(!ai.car.collectNitro());
}
const pickupTestTrack=new HarborTrack('harbor'),pickupStock=new SupplyPickups(pickupTestTrack),collector={id:0,car:new DrivingSimulation(pickupTestTrack),gun:newGun()};
for(const kind of ['ammo','medical','nitro']){pickupStock.items.length=0;collector.car.health=40;collector.gun.ammo=0;pickupStock.items.push({id:99,kind,x:collector.car.x,z:collector.car.z,distance:collector.car.trackDistance,lateral:0,age:1});pickupStock.update(.01,[collector]);}
assert.equal(pickupStock.playerAmmoCollected,1);assert.equal(pickupStock.playerRepairCollected,1);assert.equal(pickupStock.playerNitroCollected,1);assert.equal(pickupStock.playerCollected,3);pickupStock.restart();assert.equal(pickupStock.playerAmmoCollected+pickupStock.playerRepairCollected+pickupStock.playerNitroCollected,0);
const harbor=new HarborTrack('harbor'),car=new DrivingSimulation(harbor);
assert.equal(new RaceSession(harbor,true).supplies.items.length,0,'Isolated four-step practice must not show unusable race supplies');
for(const h of harbor.hazards){car.trackDistance=h.start-15;assert(firstCourseHint(harbor,car,[]).zh.includes(h.kind==='mud'?'泥浆':'刺钉'));}
for(const kind of ['medical','ammo','nitro']){car.trackDistance=20;const hint=firstCourseHint(harbor,car,[{id:0,kind,distance:25,x:0,z:0,lateral:0,age:1}]);assert(hint.zh.includes(kind==='medical'?'扳手':kind==='ammo'?'弹夹':'气瓶'));}
for(const id of ['quarry','mountain']){const t=new HarborTrack(id),c=new DrivingSimulation(t);c.onMud=true;assert.equal(firstCourseHint(t,c,[]),null);}
// The burst renderer must emit immediately on the victory page, without a launch phase.
const ts=require(path.join(path.dirname(tsc),'typescript.js')),code=ts.transpileModule(fs.readFileSync(path.join(root,'assets/scripts/VictoryFireworks.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText;
class Color{constructor(...args){this.args=args;}}class Graphics{clear(){}moveTo(){}lineTo(){}stroke(){}circle(){}fill(){}}
class Node{constructor(){this.active=true;}addChild(){}addComponent(){return new Graphics();}setSiblingIndex(){}}
const sandbox={exports:{},require:()=>({Color,Graphics,Node,Layers:{Enum:{UI_2D:1}}})};vm.runInNewContext(code,sandbox);
const f=new sandbox.exports.VictoryFireworks(new Node());assert(f.update(0,true,1,1280,720));assert.equal(f.sparks.length,36);assert(f.sparks.every(p=>p.size>=3.5&&p.y>500));
let peak=36;for(let i=0;i<360;i++){f.update(1/60,true,1,1280,720);peak=Math.max(peak,f.sparks.length);}assert(peak<=180);assert(!f.node.active);assert(!f.update(.1,true,1,1280,720));assert(f.update(0,true,2,1280,720));
const baseline={harbor:[48,51.7,49.9],quarry:[82.4,85.2,82.8],mountain:[148,153.4,157.2]},rows=[];
for(const id of ['harbor','quarry','mountain']){
 const old=Math.random;let state=17;Math.random=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
 try{const r=new RaceSession(new HarborTrack(id));r.configureOpponents(vehicles.jifeng);r.player.step=()=>{};const epochs=r.racers.map(x=>x.car.mudEpoch);r.start();let peakBoosts=0;
 for(let n=0;n<210*60;n++){r.step(1/60,{steer:0,throttle:false,brake:false});peakBoosts=Math.max(peakBoosts,r.racers.slice(1).filter(x=>x.car.boost>0).length);}
 const ai=r.racers.slice(1).map(x=>({id:x.id,elite:x.elite,finished:x.car.finished,seconds:x.car.time,health:x.car.health,recovered:x.car.mudEpoch!==epochs[x.id],shots:x.gun.sequence}));
 const regular=ai.filter(x=>!x.elite&&x.finished).map(x=>x.seconds).sort((a,b)=>a-b);assert(regular.length>=2,JSON.stringify(ai));const median=regular[Math.floor(regular.length/2)],previous=baseline[id].sort((a,b)=>a-b)[1];assert(median<previous-1.5,JSON.stringify({id,median,previous,ai}));assert(ai.filter(x=>x.finished).every(x=>!x.recovered));assert(peakBoosts>0);rows.push({id,oldRegularMedian:previous,newRegularMedian:median,peakSimultaneousBoosts:peakBoosts,ai});
 }finally{Math.random=old;}
}
fs.writeFileSync(path.join(root,'output/balance/competitive-update.json'),JSON.stringify({finiteStock:true,nitroPickupAndSharedConsumption:true,firstCourseOnlyHints:true,immediateLargerFireworks:true,ai:rows},null,2));
console.log('PASS finite initial stock and no respawns, immediate nitro for both sides, hint isolation, immediate bigger fireworks, faster AI and no recovery teleports.');console.log(JSON.stringify(rows.map(r=>({track:r.id,before:r.oldRegularMedian,after:r.newRegularMedian}))));
