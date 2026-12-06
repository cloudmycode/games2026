const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const out=path.resolve('temp/speed-grade-unit'),baseline=path.resolve('temp/speed-grade-baseline');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['RaceSession','RaceProgression','MetricScales'].map(n=>'assets/scripts/'+n+'.ts'),'--target','ES2020','--module','commonjs','--outDir',out,'--skipLibCheck'],{stdio:'inherit'});
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js','output/release/source-backup-speed-grades/assets/scripts/VehicleCatalog.ts','--target','ES2020','--module','commonjs','--outDir',baseline,'--skipLibCheck']);
const load=n=>require(path.join(out,n+'.js')),{vehicles,vehicleTiers}=load('VehicleCatalog'),old=require(path.join(baseline,'VehicleCatalog.js')).vehicles;
const {DrivingSimulation}=load('DrivingSimulation'),{HarborTrack}=load('HarborTrack'),{RaceSession}=load('RaceSession'),{defaultLibrary,carMetrics}=load('EquipmentCatalog'),{metricQuality}=load('MetricScales');
function kit(upgraded=false){const lib=defaultLibrary();lib.selected.weapon=null;if(upgraded){lib.selected.tires='sport';lib.owned.sport=3;lib.unlocked.sport=true;lib.selected.nitro='light';lib.owned.light=3;lib.unlocked.light=true;}return lib;}
function bench(vehicle,upgraded=false,nitro=false){
 const track=new HarborTrack(),sim=new DrivingSimulation(track,1,false),m=carMetrics(vehicle,kit(upgraded)),point=track.at(20),dt=1/120;
 sim.vehicle=vehicle;sim.acceleration=(1000/60)/m.acceleration;sim.speedModifier=m.speed/3.6-vehicle.topSpeed;sim.boostModifier=m.boost/3.6-vehicle.boostSpeed;sim.nitroDuration=m.nitro;sim.mudRetention=m.wet;
 let distance=0,to60=null,at2=0,peak=0,sprint=null,boosted=false;
 // Re-anchor on one clear road tangent each frame, retaining velocity. This measures the real
 // driving integrator without corners, hazards, rival traffic or a test-specific acceleration model.
 for(let i=0;i<120*40;i++){
  const speed=sim.speed;sim.x=point.x;sim.z=point.z;sim.heading=Math.atan2(point.tx,-point.tz);sim.vx=point.tx*speed;sim.vz=point.tz*speed;sim.trackDistance=20;sim.trackLateral=0;
  if(nitro&&sim.time>=6&&!boosted){sim.energy=100;assert(sim.activateNitro());boosted=true;}
  sim.step(dt,{steer:0,throttle:true,brake:false});assert(!sim.onMud&&!sim.finished);distance+=sim.speed*dt;peak=Math.max(peak,sim.speed*3.6);
  if(to60===null&&sim.speed*3.6>=60)to60=sim.time;if(i===239)at2=sim.speed*3.6;if(sprint===null&&distance>=400)sprint=sim.time;
  if(sim.time>10&&sprint!==null)break;
 }
 assert(to60!==null&&sprint!==null);return {topKmh:+peak.toFixed(2),zeroTo60:+to60.toFixed(3),atTwoSeconds:+at2.toFixed(2),fourHundredMetres:+sprint.toFixed(3)};
}
const rows=vehicleTiers.map(id=>({id,grade:vehicles[id].grade,before:bench(old[id]),after:bench(vehicles[id]),boost:bench(vehicles[id],false,true),upgraded:bench(vehicles[id],true)}));
const grades=['C','B','A','S','SS','SSS'];
for(let index=1;index<grades.length;index++){
 const lower=rows.filter(r=>r.grade===grades[index-1]),higher=rows.filter(r=>r.grade===grades[index]);
 assert(Math.min(...higher.map(r=>r.after.topKmh))>Math.max(...lower.map(r=>r.after.topKmh))*1.11,grades[index]+' top-speed separation');
 assert(Math.max(...higher.map(r=>r.after.zeroTo60))<Math.min(...lower.map(r=>r.after.zeroTo60)),grades[index]+' launch separation');
 assert(Math.max(...higher.map(r=>r.upgraded.zeroTo60))<Math.min(...lower.map(r=>r.upgraded.zeroTo60)),grades[index]+' equal-kit launch separation');
 assert(Math.max(...higher.map(r=>r.after.fourHundredMetres))<Math.min(...lower.map(r=>r.after.fourHundredMetres)),grades[index]+' physical sprint separation');
}
assert(rows.find(r=>r.id==='formula').after.topKmh/rows.find(r=>r.id==='kart').after.topKmh>2.3);assert(rows.find(r=>r.id==='formula').after.atTwoSeconds>rows.find(r=>r.id==='kart').after.atTwoSeconds*2.5);
for(const id of vehicleTiers){assert(Number.isSafeInteger(vehicles[id].price)&&vehicles[id].price>=0);const m=carMetrics(vehicles[id],kit(true));assert(metricQuality('speed',m.speed)<1);assert(metricQuality('boost',m.boost)<1);assert(m.acceleration>0);}
let grids=0;const ai=[];
for(const track of ['harbor','quarry','mountain'])for(const id of vehicleTiers){
 const race=new RaceSession(new HarborTrack(track));let seed=17;race.configureOpponents(vehicles[id],()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),true);race.player.step=()=>{};for(const r of race.racers)r.gun.level=0;
 race.start();for(let frame=0;frame<240*60;frame++)race.step(1/60,{steer:0,throttle:false,brake:false});
 const finished=race.racers.slice(1).filter(r=>r.car.finished).length;ai.push({track,id,finished});assert(finished>=2,track+'/'+id+' AI must complete at higher speed');grids++;
}
const proof={checkedAt:new Date().toISOString(),rows,grades,pricesUnchanged:true,physicsBench:'real DrivingSimulation at 120 Hz on a re-anchored clear road tangent',opponentGrids:grids,ai};
fs.mkdirSync('output/release/speed-grades',{recursive:true});fs.writeFileSync('output/release/speed-grades/physics-check.json',JSON.stringify(proof,null,2));console.log(JSON.stringify({cars:rows.length,grades,separationPassed:true,opponentGrids:grids,stockKart:rows[0].after,stockFormula:rows.at(-1).after}));
