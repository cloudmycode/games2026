const assert=require('node:assert/strict'),path=require('node:path');
const dir=path.resolve(process.argv[2]),load=name=>require(path.join(dir,name+'.js'));
const {RaceSession}=load('RaceSession'),{HarborTrack}=load('HarborTrack'),{vehicles,vehicleTiers,defaultVehiclePaint}=load('VehicleCatalog'),{RaceProgression}=load('RaceProgression');
for(const track of ['harbor','quarry','mountain'])for(const [tier,id] of vehicleTiers.entries()){
 let seed=17;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const race=new RaceSession(new HarborTrack(track));race.configureOpponents(vehicles[id],random);
 const rivals=race.racers.slice(1),allowed=vehicleTiers.slice(Math.min(3,tier+1),Math.min(3,tier+2)+1);
 assert(rivals.every(r=>allowed.includes(r.car.vehicle.id)),track+'/'+id+' rival tiers');
 assert.equal(new Set(rivals.map(r=>r.car.vehicle.paint)).size,4,'Grid paints must be distinct');
 assert(rivals.every(r=>r.car.vehicle.paint!==defaultVehiclePaint[id]),'Rivals must differ from the player paint');
 const elite=race.racers.find(r=>r.elite);assert(elite);
 assert(elite.car.acceleration>8.8&&elite.car.maxHealth>100);assert(elite.loadout.armor);assert(elite.gun.ammo===elite.gun.capacity);
 const setup=JSON.stringify(race.racers.slice(1).map(r=>[r.car.vehicle.id,r.car.maxHealth,r.car.acceleration]));
 race.player.x=9999;race.configureOpponents(vehicles[id],()=>0);assert.equal(JSON.stringify(race.racers.slice(1).map(r=>[r.car.vehicle.id,r.car.maxHealth,r.car.acceleration])),setup);
 // Isolate tier/paint/driver performance; combat and wreck behaviour have separate checks.
 for(const racer of race.racers)racer.gun.level=0;
 race.player.step=()=>{};
 race.start();for(let i=0;i<60*210;i++)race.step(1/60,{steer:0,throttle:false,brake:false});
 assert(race.racers.slice(1).some(r=>r.car.finished),'No opponent finishes '+track+'/'+id);assert(elite.car.finished,'Elite did not finish '+track+'/'+id);
 race.restart();race.configureOpponents(vehicles[id],()=>.99);assert.equal(race.racers.find(r=>r.elite).id,4);
}
// Unlock progress, rather than an equipped starter car, controls the candidate tiers.
const progressed=new RaceSession(new HarborTrack());
progressed.configureOpponents(vehicles.feiyan,()=>0,true,['feiyan','jifeng']);
assert(progressed.racers.slice(1).every(r=>r.car.vehicle.id==='leiting'&&r.gun.level===0));
progressed.configureOpponents(vehicles.feiyan,()=>.99,true,['feiyan','jifeng','leiting']);
assert(progressed.racers.slice(1).every(r=>r.car.vehicle.id==='gale'));
const draws=new Set();
for(const roll of [0,.99]){const r=new RaceSession(new HarborTrack());r.configureOpponents(vehicles.feiyan,()=>roll);for(const v of r.racers.slice(1))draws.add(v.car.vehicle.id);}
assert.deepEqual([...draws],['jifeng','leiting']);
class Storage{data=new Map();getItem(k){return this.data.get(k)??null}setItem(k,v){this.data.set(k,v)}}
const storage=new Storage();let p=new RaceProgression(storage);assert.equal(p.purchaseCar('leiting'),'locked');p.settle(1,1,70);p.settle(2,1,100,'quarry');assert(p.carUnlocked('leiting'));assert(!p.ownsCar('leiting'));
for(let i=3;i<8;i++)p.settle(i,1,100,'quarry');const before=p.balance;assert.equal(p.purchaseCar('leiting'),'bought');assert.equal(p.balance,before-980);assert.equal(p.selectedCar,'leiting');p=new RaceProgression(storage);assert(p.ownsCar('leiting'));assert.equal(p.selectedCar,'leiting');
console.log('PASS 12 stage/tier grids, unlocked progress +1/+2 model pools, distinct random paints, top-tier cap, stable setup, race rerolls, AI finishes and purchase/reload.');
