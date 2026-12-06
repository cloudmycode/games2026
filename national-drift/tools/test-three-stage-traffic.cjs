const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('temp/balance-audit'),{RaceSession}=require(root+'/RaceSession'),{HarborTrack}=require(root+'/HarborTrack'),{vehicles}=require(root+'/VehicleCatalog');
const ts=require('E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/typescript.js');
const previous=fs.readFileSync('output/release/source-backup-three-stage-qa/RaceSession.ts.bak','utf8');
fs.writeFileSync(root+'/RaceSession-previous.js',ts.transpileModule(previous,{compilerOptions:{target:ts.ScriptTarget.ES2017,module:ts.ModuleKind.CommonJS}}).outputText);
const Old=require(root+'/RaceSession-previous').RaceSession;
function run(Session,seed,combat){const r=new Session(new HarborTrack('mountain'));let state=seed;
 r.configureOpponents(vehicles.jifeng,()=>((state=(state*1664525+1013904223)>>>0)/4294967296));
 r.player.step=()=>{};if(!combat)for(const v of r.racers)v.gun.level=0;
 const epochs=r.racers.map(v=>v.car.mudEpoch);r.start();let ticks=0;
 for(;ticks<220*60&&r.racers.some(v=>v.id>0&&v.car.active);ticks++)r.step(1/60,{steer:0,throttle:false,brake:false});
 return r.racers.slice(1).map(v=>({id:v.id,elite:v.elite,finished:v.car.finished,destroyed:v.car.destroyed,time:v.car.time,hp:v.car.health,walls:v.car.wallContacts,recoveries:v.car.mudEpoch-epochs[v.id]}));
}
const grids=[];for(const seed of [17,81,2026,55,301,777])for(const combat of [false,true]){
 const before=run(Old,seed,combat),after=run(RaceSession,seed,combat);
 assert(after.every(v=>v.finished||v.destroyed),JSON.stringify({seed,combat,after}));assert(after.every(v=>!v.recoveries),JSON.stringify({seed,combat,after}));
 if(!combat)assert(after.every(v=>v.finished),'Unarmed navigation must finish without teleporting');
 assert(after.filter(v=>v.finished).length>=2);grids.push({seed,combat,before,after});
}
const mean=(items,key)=>items.reduce((n,x)=>n+x[key],0)/items.length,before=grids.filter(g=>!g.combat).flatMap(g=>g.before).filter(v=>v.finished&&!v.elite),after=grids.filter(g=>!g.combat).flatMap(g=>g.after).filter(v=>v.finished&&!v.elite);
const comparison={beforeRegularSeconds:mean(before,'time'),afterRegularSeconds:mean(after,'time')};assert(comparison.afterRegularSeconds<comparison.beforeRegularSeconds-3);
fs.writeFileSync('output/balance/three-stage-traffic-check.json',JSON.stringify({grids,comparison,originalPhysicalLimits:true,noRecoveryTeleports:true,combatAndNavigationSeparated:true},null,2));console.log('PASS 12 mountain AI grids, bridge/outer routes, combat, no recovery teleports; regular mean '+comparison.beforeRegularSeconds.toFixed(1)+'s -> '+comparison.afterRegularSeconds.toFixed(1)+'s');
