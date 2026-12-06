const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'temp/independent-weapon-tests');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['RaceProgression','GunBattle'].map(n=>path.join(root,'assets/scripts',n+'.ts')),'--target','ES2017','--module','commonjs','--outDir',out,'--skipLibCheck']);
const load=n=>require(path.join(out,n+'.js')),{RaceProgression}=load('RaceProgression'),{weaponFamilies,weaponCatalog}=load('WeaponCatalog'),{gearAt,gearMaxLevel}=load('EquipmentCatalog'),{weaponPart}=load('PartsCatalog'),{newGun}=load('GunBattle');
const key='national-drift/harbor-progress-v1';class Storage{data=new Map();fail=false;getItem(k){return this.data.get(k)??null;}setItem(k,v){if(this.fail)throw Error('disk');this.data.set(k,v);}}
const storage=new Storage();let p=new RaceProgression(storage);assert(p.available);assert.equal(p.loadout.weapon,0);
assert(weaponFamilies.every(f=>p.library.unlocked[f]&&p.gearQualified(f)));assert(weaponCatalog.every(w=>!('rank'in w)&&!('condition'in w)));
assert(p.settle(p.nextRaceId(),1,90,'harbor'));const save=JSON.parse(storage.getItem(key));save.balance=100000;storage.setItem(key,JSON.stringify(save));p=new RaceProgression(storage);assert(!p.career.completed.includes('quarry'));assert(!p.career.completed.includes('mountain'));
// Purchase in reverse presentation order without owning a preceding weapon or clearing another stage.
for(const family of [...weaponFamilies].reverse()){
 const before={...p.library.owned},car=p.selectedCar;assert.equal(p.purchaseGear(family),'bought');assert.equal(p.library.owned[family],1);assert.equal(p.selectedCar,car);
 for(const other of weaponFamilies)if(other!==family)assert.equal(p.library.owned[other],before[other]);
}
const upgrades=[];
for(const family of weaponFamilies){
 const levels={...p.library.owned},balance=p.balance,cost=weaponCatalog.find(w=>w.id===family).upgrades[0];
 assert.equal(p.upgradeGear(family),'bought');assert.equal(p.library.owned[family],2);assert.equal(p.balance,balance-cost);
 for(const other of weaponFamilies)if(other!==family)assert.equal(p.library.owned[other],levels[other],family+' changed '+other);
 p=new RaceProgression(storage);assert(p.available);assert.equal(p.library.owned[family],2);upgrades.push(family);
}
assert.equal(p.upgradeGear('sniper'),'bought');assert.equal(p.library.owned.sniper,3);assert.equal(p.library.owned.flame,2);
assert.equal(p.equipGear('sniper'),'selected');assert.equal(p.loadout.weapon,3);assert.equal(newGun(p.loadout.weapon,p.weaponFamily).capacity,5);
assert.equal(p.equipGear('flame'),'selected');assert.equal(p.loadout.weapon,2);assert.equal(newGun(p.loadout.weapon,p.weaponFamily).capacity,69);assert.equal(weaponPart('flame',2).level,2);
p=new RaceProgression(storage);assert.equal(p.weaponFamily,'flame');assert.equal(p.library.owned.flame,2);assert.equal(p.library.owned.sniper,3);assert.equal(p.upgradeGear('sniper'),'owned');
const levels={...p.library.owned},balance=p.balance;storage.fail=true;assert.equal(p.upgradeGear('flame'),'save-failed');assert.deepEqual(p.library.owned,levels);assert.equal(p.balance,balance);storage.fail=false;
// Old locks are migrated into independent availability; purchased levels and the selected model remain intact.
const legacy=JSON.parse(storage.getItem(key));legacy.library.owned.minigun=0;legacy.library.unlocked.minigun=false;legacy.weapons.minigun={owned:0,equipped:0};storage.setItem(key,JSON.stringify(legacy));p=new RaceProgression(storage);assert(p.available);assert(p.library.unlocked.minigun);assert.equal(p.library.owned.minigun,0);assert.equal(p.library.owned.sniper,3);assert.equal(p.library.owned.flame,2);assert.equal(p.weaponFamily,'flame');
assert(gearAt('weapon').every(g=>!g.condition&&gearMaxLevel(g)===3));
const result={independentModels:13,reversePurchaseWithoutPrerequisites:true,isolatedUpgradeFamilies:upgrades,saveReload:true,sniperLevel:3,flameLevel:2,oldLocksMigrated:true,failedWritesAtomic:true};
fs.mkdirSync('output/release/weapon-library-13',{recursive:true});fs.writeFileSync('output/release/weapon-library-13/independent-levels-unit.json',JSON.stringify(result,null,2));console.log('PASS all 13 independent purchases/upgrades, level isolation, selected-weapon stats, reload and lock migration.');
