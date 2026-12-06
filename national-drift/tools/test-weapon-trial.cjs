const assert=require('node:assert/strict'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'temp/weapon-trial-tests');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',path.join(root,'assets/scripts/RaceProgression.ts'),'--target','ES2017','--module','commonjs','--outDir',out,'--skipLibCheck']);
const {RaceProgression,weaponTrialBackupKey}=require(path.join(out,'RaceProgression.js')),{weaponFamilies}=require(path.join(out,'WeaponCatalog.js'));
const key='national-drift/harbor-progress-v1';class Storage{data=new Map();fail=false;getItem(k){return this.data.get(k)??null;}setItem(k,v){if(this.fail)throw Error('disk');this.data.set(k,v);}}
const storage=new Storage();let normal=new RaceProgression(storage);assert.equal(normal.loadout.weapon,0);
for(let i=0;i<8;i++)normal.settle(normal.nextRaceId(),1,80+i,'harbor');
normal.purchaseGear('pistol');normal.upgradeGear('pistol');normal.upgradeGear('pistol');normal.equipGear('pistol');normal.purchaseGear('sport');normal.equipGear('sport');
const original=storage.getItem(key),before={balance:normal.balance,car:normal.selectedCar,career:normal.career,library:normal.library};
let trial=new RaceProgression(storage,{unlockWeaponsForTesting:true});assert(trial.available);assert(trial.weaponTrialActive);assert.equal(storage.getItem(weaponTrialBackupKey),original);
for(const f of weaponFamilies){assert(trial.library.unlocked[f]);assert(trial.library.owned[f]>=1);assert.equal(trial.library.owned[f],Math.max(1,before.library.owned[f]));}
assert.equal(trial.balance,before.balance);assert.equal(trial.selectedCar,before.car);assert.deepEqual(trial.career,before.career);assert.equal(trial.library.selected.tires,'sport');assert.equal(trial.library.owned.pistol,3);assert.equal(trial.weaponFamily,'sniper');assert.equal(trial.loadout.weapon,1);
assert.equal(trial.equipGear('flame'),'selected');trial=new RaceProgression(storage,{unlockWeaponsForTesting:true});assert.equal(trial.weaponFamily,'flame');assert.equal(trial.balance,before.balance);assert.equal(storage.getItem(weaponTrialBackupKey),original);
const reloaded=new RaceProgression(storage);for(const f of weaponFamilies)assert(reloaded.library.owned[f]>=1);assert.equal(reloaded.weaponFamily,'flame');
const fresh=new Storage(),freshTrial=new RaceProgression(fresh,{unlockWeaponsForTesting:true});assert.equal(freshTrial.balance,0);assert.equal(freshTrial.weaponFamily,'sniper');for(const f of weaponFamilies)assert.equal(freshTrial.library.owned[f],1);
const broken=new Storage();broken.fail=true;const failed=new RaceProgression(broken,{unlockWeaponsForTesting:true});assert(failed.available);assert.equal(failed.loadout.weapon,0);assert.equal(failed.balance,0);
console.log('PASS 13 trial weapons owned/unlocked, sniper default once, original save backed up, money/car/career/upgrades preserved, selection survives reload, write failure leaves progress untouched.');
