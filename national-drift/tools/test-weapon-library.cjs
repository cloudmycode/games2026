/* Regression checks for the approved 13-model weapon roster and its distinct combat rules. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),vm=require('node:vm');
const {execFileSync}=require('node:child_process'),root=path.resolve(__dirname,'..'),out=path.join(root,'temp/weapon-library-tests');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['RaceSession','RaceProgression','AmmoDisplay','ToonWeaponData'].map(n=>path.join(root,'assets/scripts',n+'.ts')),'--target','ES2020','--module','commonjs','--outDir',out,'--skipLibCheck']);
const load=n=>require(path.join(out,n+'.js')),{weaponCatalog,weaponFamilies,weaponMountScale}=load('WeaponCatalog'),{weaponPart,weaponMuzzle}=load('PartsCatalog'),{weaponRoofOffset}=load('WeaponMounts'),{GunBattle,newGun}=load('GunBattle'),{HarborTrack}=load('HarborTrack'),{DrivingSimulation}=load('DrivingSimulation'),{RaceProgression}=load('RaceProgression'),{ammoDisplay}=load('AmmoDisplay'),{SupplyPickups}=load('SupplyPickups');
assert.deepEqual(weaponFamilies,['pistol','revolver','smg','rifle','rifleB','shotgun','sniper','lmg','hmg','grenade','flame','rocket','minigun']);
const {vehicleTiers}=load('VehicleCatalog');
const selected=JSON.parse(fs.readFileSync('output/asset-audit/toon-soldiers/selected-13/selection.json')),manifest=JSON.parse(fs.readFileSync('output/asset-audit/toon-soldiers/game-import-manifest.json'));
const native=load('ToonWeaponData'),browser=JSON.parse(fs.readFileSync('tools/home-front/workshop/models.json'));
assert.equal(manifest.sourceTriangles,2850);assert.equal(native.toonWeaponAtlas,browser.weaponAtlas);assert.equal(native.toonWeaponSurface,browser.weaponSurface);
const pack={};vm.runInNewContext(fs.readFileSync('tools/home-front/workshop/model-pack.js','utf8'),{window:pack});assert.deepEqual(JSON.parse(zlib.gunzipSync(Buffer.from(pack.DriftWorkshopModelPack,'base64'))),browser);
assert.equal(browser.weaponInspectionScale,4.2);assert.equal(browser.weaponLengths.pistol,.52);assert.equal(browser.weaponLengths.revolver,.58);assert(browser.weaponLengths.sniper/browser.weaponLengths.pistol>2);
assert.equal(browser.weaponMountScale,weaponMountScale);
let meshes=0;
for(const [index,w]of weaponCatalog.entries()){
 assert.equal('rank' in w,false);assert.equal(w.source,selected.weapons[index].id);assert.equal(native.toonWeaponSources[w.id],'weapon_'+w.source);
 for(let level=1;level<=3;level++){
  const g=native.toonWeaponMounts[w.id][level],b=browser.weaponMounts[w.id][level],inspection=native.toonWeaponInspections[w.id][level],muzzle=weaponMuzzle(w.id),vertices=g.positions.length/3;
  assert.deepEqual(g.positions,b.p);assert.deepEqual(g.normals,b.n);assert.deepEqual(g.uvs,b.u);assert.deepEqual(g.indices,b.i);assert.equal(b.weaponId,w.id);
  assert.equal(inspection.indices.length/3,selected.weapons[index].triangles);assert.equal(g.uvs.length,vertices*2);assert.equal(g.normals.length,vertices*3);assert.equal(g.colors.length,vertices*4);assert(g.positions.every(Number.isFinite));assert(g.indices.every(i=>i>=0&&i<vertices));
  const gunStart=vertices-selected.weapons[index].vertices,p=[];for(let i=gunStart;i<vertices;i++)p.push(g.positions.slice(i*3,i*3+3));
  const minZ=Math.min(...p.map(v=>v[2])),maxZ=Math.max(...p.map(v=>v[2])),front=p.filter(v=>v[2]<=minZ+(maxZ-minZ)*.002+.000001);
  assert(Math.abs(maxZ-minZ-w.length*weaponMountScale)<.00001,w.id+' enlarged vehicle length');const ip=inspection.positions.filter((_,i)=>i%3===2);assert(Math.abs(Math.max(...ip)-Math.min(...ip)-w.length*browser.weaponInspectionScale)<.00002,w.id+' common inspection magnification');assert(Math.abs(minZ+muzzle.forward)<.00001);assert(Math.abs((Math.min(...front.map(v=>v[1]))+Math.max(...front.map(v=>v[1])))/2-muzzle.height)<.00001);assert(Math.min(...p.map(v=>v[1]))>=1.4099);meshes++;
  const part=weaponPart(w.id,level);assert(part.damage>0&&part.range>0&&part.interval>0&&part.capacity>0);if(w.id==='sniper')assert.equal(part.capacity,5);
 }
}
const track=new HarborTrack('harbor');
const finishAim=(battle,racers)=>battle.update(.45,racers,false,false);
const racer=(id,family='rifle',x=0,z=0,level=1)=>{const car=new DrivingSimulation(track);Object.assign(car,{x,z,heading:0,vx:0,vz:0,time:20});return{id,car,gun:newGun(level,family)};};
// All muzzle anchors and ammunition units match the mesh on every vehicle roof.
for(const w of weaponCatalog)for(const carId of vehicleTiers){
 const p=racer(0,w.id),target=racer(1,'pistol',0,-4),battle=new GunBattle();p.car.vehicle={...p.car.vehicle,id:carId};battle.reset([p,target]);assert(battle.fire(p));if(w.id==='sniper')finishAim(battle,[p,target]);assert.equal(p.gun.ammo,p.gun.capacity-1);
 const origin=w.id==='sniper'?battle.traces[0]:w.id==='flame'?battle.flames[0]:battle.bullets[0];assert(Math.abs(origin.height-weaponMuzzle(w.id).height-weaponRoofOffset(carId)-.11)<.00001);assert(!battle.fire(p),'Cooldown must block duplicate fire');
}
// Holding a semi-auto trigger cannot bypass release or bolt cycling. Autos keep firing.
for(const w of weaponCatalog){const p=racer(0,w.id),t=racer(1,'pistol',0,-5);t.car.maxHealth=t.car.health=100000;const b=new GunBattle();b.reset([p,t]);for(let i=0;i<180;i++)b.update(1/60,[p,t],true,false);assert.equal(w.automatic?p.gun.sequence>1:p.gun.sequence===1,true,w.id);if(!w.automatic){b.update(.01,[p,t],false,false);b.update(.01,[p,t],true,false);if(w.id==='sniper')finishAim(b,[p,t]);assert.equal(p.gun.sequence,2,w.id+' new press');}}
// Sniper: visible aim precedes instant hit; nearest-active selection, fixed five rounds, cancellation and bolt lockout.
{
 const p=racer(0,'sniper'),far=racer(1,'pistol',0,-10),near=racer(2,'pistol',3,4),dead=racer(3,'pistol',0,-1),finished=racer(4,'pistol',1,0);dead.car.health=0;finished.car.finished=true;near.car.health=near.car.maxHealth=1000;
 const b=new GunBattle(),rs=[p,far,near,dead,finished];b.reset(rs);assert(b.fire(p));assert.equal(p.gun.targetId,2);assert.equal(near.car.health,1000);assert.equal(p.gun.ammo,5);assert(!b.fire(p),'No stacked shots during laser aim');b.update(.20,rs,false,false);assert.equal(p.gun.sequence,0);assert.equal(near.car.health,1000);b.update(.25,rs,false,false);assert.equal(near.car.health,948);assert.equal(far.car.health,100);assert.equal(b.bullets.length,0);assert.equal(b.traces.length,1);assert.equal(p.gun.ammo,4);assert.equal(p.gun.cooldown,2.3);
 for(let i=0;i<4;i++){p.gun.cooldown=0;assert(b.fire(p));finishAim(b,rs);}assert.equal(p.gun.ammo,0);p.gun.cooldown=0;assert(!b.fire(p));assert.equal(ammoDisplay(p.gun).cells,5);
 b.reset(rs);near.car.x=25;near.car.z=0;far.car.z=-24.001;assert(!b.fire(p));assert.equal(p.gun.ammo,5);far.car.z=-24;assert(b.fire(p));assert.equal(p.gun.targetId,1);
 const stock=new SupplyPickups(track);stock.items.length=0;stock.items.push({id:99,kind:'ammo',x:p.car.x,z:p.car.z,distance:0,lateral:0,age:1});p.gun.ammo=4;stock.update(.01,[p]);assert.equal(p.gun.ammo,5);
 // A target leaving range, or the shooter being destroyed, cancels without ammo loss.
 far.car.z=-30;finishAim(b,rs);assert.equal(p.gun.aimRemaining,0);assert.equal(p.gun.sequence,0);assert.equal(p.gun.ammo,5);
 far.car.z=-10;assert(b.fire(p));p.car.health=0;finishAim(b,rs);assert.equal(p.gun.ammo,5);assert.equal(p.gun.sequence,0);p.car.health=100;
 // Track moving targets through the aiming interval and hit the current nearest active car.
 near.car.x=5;near.car.z=0;assert(b.fire(p));b.update(.2,rs,false,false);far.car.z=-3;b.update(.25,rs,false,false);assert.equal(p.gun.targetId,1);assert.equal(far.car.health,48);assert.equal(p.gun.ammo,4);
}
// Flame: several cars inside a cone burn together; behind, side and beyond-range cars remain untouched.
{
 const p=racer(0,'flame'),front=racer(1,'pistol',0,-4),edge=racer(2,'pistol',1.1,-5),side=racer(3,'pistol',5,-4),back=racer(4,'pistol',0,3),outside=racer(5,'pistol',0,-7.01),rs=[p,front,edge,side,back,outside],b=new GunBattle();b.reset(rs);
 assert(b.fire(p));assert.equal(front.car.health,98);assert.equal(edge.car.health,98);for(const r of [side,back,outside])assert.equal(r.car.health,100);assert.equal(b.flames.length,1);assert.equal(b.flames[0].length,6);assert.equal(p.gun.ammo,59);assert.equal(b.bullets.length,0);
 for(let i=0;i<60;i++)b.update(1/60,rs,false,false);assert(front.car.health<98&&front.car.health>=94);for(let i=0;i<65;i++)b.update(1/60,rs,false,false);const hp=front.car.health;for(let i=0;i<60;i++)b.update(1/60,rs,false,false);assert.equal(front.car.health,hp);assert.equal(b.burns.length,0);assert.equal(b.flames.length,0);
 p.gun.ammo=0;assert(!b.fire(p));
 b.reset(rs);assert(b.fire(p));assert(b.burns.length>0);b.decay(1.01);assert.equal(b.burns.length,0,'Flames also expire in the result background');
}
// Real projectile sweeps, spread, inherited grenade velocity, rocket direct and area damage.
for(const family of ['pistol','revolver','smg','rifle','rifleB','shotgun','lmg','hmg','grenade','rocket','minigun']){
 const p=racer(0,family),t=racer(1,'pistol',0,-5),b=new GunBattle();b.reset([p,t]);assert(b.fire(p));assert.equal(b.bullets.length,weaponPart(family,1).pellets);for(let i=0;i<100;i++)b.update(.01,[p,t],false,false);assert(t.car.health<100,family+' must hit');assert.equal(p.car.health,100);if(['grenade','rocket'].includes(family))assert(t.car.lastHit.cause==='grenade');
}
{const p=racer(0,'grenade');p.car.vx=8;p.car.vz=3;const b=new GunBattle();assert(b.fire(p));assert.equal(b.bullets[0].vx,8);assert.equal(b.bullets[0].vz,3-weaponPart('grenade',1).speed);}
class Storage{data=new Map();fail=false;getItem(k){return this.data.get(k)??null;}setItem(k,v){if(this.fail)throw Error('disk');this.data.set(k,v);}}
// Fresh progression keeps all 13 independent weapon records, retains independent upgrades and survives reloads.
const storage=new Storage();let progression=new RaceProgression(storage);assert(progression.available);assert.equal(progression.loadout.weapon,0);assert.equal(progression.purchaseGear('pistol'),'insufficient');
for(const stage of ['harbor','quarry','mountain'])for(let i=0;i<120;i++)assert(progression.settle(progression.nextRaceId(),1,60+i,stage));
assert(weaponFamilies.every(f=>progression.library.unlocked[f]));
for(const w of weaponCatalog){assert(progression.gearQualified(w.id));if(!progression.library.unlocked[w.id])assert.equal(progression.unlockGear(w.id),'bought');assert.equal(progression.purchaseGear(w.id),'bought');assert.equal(progression.upgradeGear(w.id),'bought');assert.equal(progression.upgradeGear(w.id),'bought');assert.equal(progression.equipGear(w.id),'selected');const before=progression.balance;progression=new RaceProgression(storage);assert(progression.available);assert.equal(progression.balance,before);assert.equal(progression.weaponFamily,w.id);assert.equal(progression.loadout.weapon,3);}
// Historical 3-family save expands missing slots without erasing wallet, car, upgrade or selected family.
const key='national-drift/harbor-progress-v1',legacy=JSON.parse(storage.getItem(key));delete legacy.ownedCars;delete legacy.career.vehicleWins;legacy.career.cars=['feiyan','jifeng','leiting','gale'];legacy.balance=12345;legacy.selectedCar='jifeng';legacy.ownsJifeng=true;legacy.library.selected.weapon='shotgun';legacy.weaponFamily='shotgun';legacy.library.owned.shotgun=2;
for(const w of weaponCatalog)if(!['rifle','shotgun','grenade'].includes(w.id)){delete legacy.library.owned[w.id];delete legacy.library.unlocked[w.id];delete legacy.weapons[w.id];}
legacy.library.owned.rifle=3;legacy.library.owned.grenade=1;legacy.career.pending=[];legacy.career.unseen=[];legacy.lastReward=null;storage.setItem(key,JSON.stringify(legacy));progression=new RaceProgression(storage);assert(progression.available);assert.equal(progression.balance,12345);assert.equal(progression.selectedCar,'jifeng');assert.equal(progression.weaponFamily,'shotgun');assert.equal(progression.loadout.weapon,2);assert.equal(progression.library.owned.rifle,3);assert.equal(progression.library.owned.grenade,1);assert.equal(progression.library.owned.sniper,0);assert.equal(Object.keys(progression.weaponCollection).length,13);
storage.fail=true;const balance=progression.balance;assert.equal(progression.upgradeGear('shotgun'),'save-failed');assert.equal(progression.balance,balance);assert.equal(progression.library.owned.shotgun,2);
const results={passed:true,models:13,upgradeMeshes:meshes,sourceTriangles:2850,roofMuzzleCases:weaponCatalog.length*vehicleTiers.length,sniper:'0.45s laser aim then nearest active instant hit, fixed five, press and bolt, cancel without charge',flame:'six metre cone, continuous fuel, multiple targets, bounded afterburn',saveMigration:true};fs.mkdirSync('output/release/weapon-library-13',{recursive:true});fs.writeFileSync('output/release/weapon-library-13/unit-verification.json',JSON.stringify(results,null,2));console.log('PASS',JSON.stringify(results));
