const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const out=path.resolve('temp/fourteen-cars-unit');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['RaceProgression','RaceSession','SimpleRacerData','SimpleRacerPaint','WeaponMounts'].map(n=>'assets/scripts/'+n+'.ts'),'--target','ES2020','--module','commonjs','--outDir',out,'--skipLibCheck'],{stdio:'inherit'});
const load=n=>require(path.join(out,n+'.js'));
const {vehicles,vehicleTiers,starterVehicle,vehiclePaints,opponentGrade}=load('VehicleCatalog'),{simpleCars,simpleAtlas}=load('SimpleRacerData');
const {paintedCarBody}=load('SimpleRacerPaint'),{weaponRoofOffset}=load('WeaponMounts'),{RaceProgression}=load('RaceProgression');
assert.equal(vehicleTiers.length,14);assert.equal(starterVehicle,'derby');assert.deepEqual(Object.keys(vehicles),vehicleTiers);assert.deepEqual(Object.keys(simpleCars).sort(),[...vehicleTiers].sort());
assert.deepEqual(vehicleTiers.map(id=>vehicles[id].grade).sort(),['C','C','C','B','B','A','A','A','A','S','S','S','SS','SSS'].sort());
for(const [index,id] of vehicleTiers.entries()){
 const a=simpleCars[id],v=vehicles[id];assert(!/MotorBike|DirtBike/.test(a.source));assert.equal(a.wheels.length,4);assert.equal(a.wheels.filter(w=>w.front).length,2);
 assert.equal(a.bounds[0][1],0);assert(Number.isFinite(weaponRoofOffset(id)));assert.equal(weaponRoofOffset(id),a.weaponOffsetY);
 if(index&&index<12)assert(v.price>vehicles[vehicleTiers[index-1]].price);
 for(const w of a.wheels){assert(Math.abs(Math.abs(w.center[0])-v.halfTrack)<.002,id+' track');assert(Math.abs(w.center[2]-(w.front?v.frontAxle:v.rearAxle))<.002,id+' axle');
  const ys=w.mesh.positions.filter((_,i)=>i%3===1);assert(Math.abs((Math.max(...ys)-Math.min(...ys))/2-w.radius)<.005,id+' radius');}
 assert(Math.abs(a.wheels.reduce((sum,w)=>sum+w.radius,0)/4-v.wheelRadius)<.005,id+' mean radius');
 for(const m of [a.body,a.full,...a.wheels.map(w=>w.mesh)]){const n=m.positions.length/3;assert.equal(m.uvs.length,n*2);assert.equal(m.normals.length,n*3);assert.equal(m.colors.length,n*4);assert(m.positions.every(Number.isFinite));assert(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<n));}
 for(const paint of Object.keys(vehiclePaints)){const before=a.body.uvs.slice(),result=paintedCarBody({...v,paint},a.body);assert.deepEqual(a.body.uvs,before);assert.strictEqual(result.positions,a.body.positions);if(paint!==load('VehicleCatalog').defaultVehiclePaint[id])assert(result.uvs.some((v,i)=>v!==before[i]),id+' repaint');}
}
assert.deepEqual(Buffer.from(simpleAtlas.split(',')[1],'base64'),fs.readFileSync('assets/resources/simple-racer/atlas.png'));
class Storage{data=new Map();fail=false;getItem(k){return this.data.get(k)??null}setItem(k,v){if(this.fail)throw Error('write failed');this.data.set(k,v)}}
const storage=new Storage();let p=new RaceProgression(storage);assert(p.available);assert.equal(p.selectedCar,'derby');assert(p.ownsCar('derby'));assert(!p.ownsCar('feiyan'));assert.equal(p.purchaseCar('formula'),'locked');
const key='national-drift/harbor-progress-v1';let race=0;const notices=[];
function podium(track='harbor',place=1){const id=p.nextRaceId(),before=p.balance,wins=p.career.vehicleWins,reward=p.settle(id,place,75,track);assert(reward);race++;
 const paid=p.balance;assert.deepEqual(p.settle(id,place,75,track),reward);assert.equal(p.balance,paid);assert.equal(p.career.vehicleWins,Math.min(13,wins+(place<=3?1:0)));assert(paid>before);
 while(p.pendingUnlock){notices.push(p.pendingUnlock.id);assert(p.acknowledgeUnlock());}p=new RaceProgression(storage);assert(p.available);assert.equal(p.balance,paid);return reward;}
podium('harbor',4);assert.equal(p.career.vehicleWins,0);assert(!p.carUnlocked('quad'));
podium();assert(p.carUnlocked('feiyan'));assert(!p.ownsCar('feiyan'));while(p.balance<vehicles.feiyan.price)podium();assert.equal(p.purchaseCar('feiyan',false),'bought');assert.equal(p.selectedCar,'derby');assert.equal(p.selectCar('feiyan'),'selected');
storage.fail=true;const beforeFailed=p.balance,podiumExpectedFailure=p.settle(p.nextRaceId(),1,80,'quarry');assert.equal(podiumExpectedFailure,null);assert.equal(p.balance,beforeFailed);storage.fail=false;
podium('quarry');assert(p.trackUnlocked('mountain'));
for(const id of vehicleTiers.slice(2)){
 while(!p.carUnlocked(id)||p.balance<vehicles[id].price)podium('mountain');
 const balance=p.balance;assert.equal(p.purchaseCar(id),'bought');assert.equal(p.balance,balance-vehicles[id].price);assert(p.ownsCar(id));assert.equal(p.selectedCar,id);
 p=new RaceProgression(storage);assert(p.available);assert(p.ownsCar(id));assert.equal(p.selectedCar,id);
}
assert.equal(vehicleTiers.filter(id=>p.ownsCar(id)).length,14);assert.equal(p.career.vehicleWins,13);assert.equal(notices.filter(n=>n.startsWith('car:')).length,13);
// A four-car save keeps its selected car, balance, receipts and ownership after migration.
const legacy=JSON.parse(storage.data.get(key));delete legacy.ownedCars;delete legacy.career.vehicleWins;
legacy.balance=7777;legacy.selectedCar='leiting';legacy.ownsJifeng=legacy.ownsLeiting=legacy.ownsGale=true;legacy.career.cars=['feiyan','jifeng','leiting','gale'];legacy.career.pending=['car:gale'];legacy.career.unseen=['car:gale'];
const legacyStorage=new Storage();legacyStorage.data.set(key,JSON.stringify(legacy));const migrated=new RaceProgression(legacyStorage);
assert(migrated.available);assert.equal(migrated.balance,7777);assert.equal(migrated.selectedCar,'leiting');assert(['derby','feiyan','jifeng','leiting','gale'].every(id=>migrated.ownsCar(id)));assert.equal(migrated.pendingUnlock.id,'car:gale');assert.equal(migrated.career.vehicleWins,10);
assert(migrated.acknowledgeUnlock());assert.equal(new RaceProgression(legacyStorage).selectedCar,'leiting');
// Matching uses the expanded collection, caps at F1 and retains distinct opponent paints.
const {RaceSession}=load('RaceSession'),{HarborTrack}=load('HarborTrack');let grids=0;
for(const track of ['harbor','quarry','mountain'])for(const [index,id] of vehicleTiers.entries()){
 let seed=17;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const r=new RaceSession(new HarborTrack(track));r.configureOpponents(vehicles[id],random,true);const rivals=r.racers.slice(1),pool=vehicleTiers.slice(Math.min(13,index+1),Math.min(13,index+2)+1);
 assert(rivals.every(v=>track==='harbor'?v.car.vehicle.id===id:v.car.vehicle.grade===opponentGrade(vehicles[id].grade)));assert.equal(new Set(rivals.map(v=>v.car.vehicle.paint)).size,4);assert.equal(rivals.filter(v=>v.elite).length,1);assert(rivals.every(v=>Number.isFinite(v.car.acceleration)));grids++;
 if(['kart','monster','formula'].includes(id)){r.player.step=()=>{};for(const v of rivals)v.gun.level=0;r.start();for(let frame=0;frame<60*210;frame++)r.step(1/60,{steer:0,throttle:false,brake:false});assert(rivals.some(v=>v.car.finished),track+'/'+id+' AI finish');}
}
const proof={checkedAt:new Date().toISOString(),vehicles:vehicleTiers.map(id=>({id,grade:vehicles[id].grade,source:simpleCars[id].source,price:vehicles[id].price})),podiumUnlockOrder:true,receiptIdempotency:true,allPurchasedAndReloaded:true,legacyFourCarSavePreserved:true,failedSaveAtomic:true,races:race,opponentGrids:grids,aiFinishCases:9};
fs.mkdirSync('output/release/fourteen-cars',{recursive:true});fs.writeFileSync('output/release/fourteen-cars/unit-check.json',JSON.stringify(proof,null,2));console.log(JSON.stringify({...proof,vehicles:14}));
