const assert=require('node:assert/strict'),path=require('node:path');
const dir=path.resolve(process.argv[2]);const load=n=>require(path.join(dir,n+'.js'));
const {HarborTrack}=load('HarborTrack'),{DrivingSimulation}=load('DrivingSimulation'),{newGun,GunBattle}=load('GunBattle'),{SupplyPickups}=load('SupplyPickups'),{RaceProgression}=load('RaceProgression'),{startLightState}=load('StartLights'),{EngineDriveModel}=load('EngineDriveModel');
const track=new HarborTrack();
const racer=(id=0,family='rifle',level=1)=>({id,gun:newGun(level,family),car:new DrivingSimulation(track,2,true)});
for(const [family,caps] of Object.entries({rifle:[80,92,104],shotgun:[12,14,16],grenade:[8,9,10]}))for(let level=1;level<=3;level++){
 const r=racer(0,family,level),w=new GunBattle();assert.equal(r.gun.ammo,caps[level-1]);let volleys=0,projectiles=0;
 while(r.gun.ammo>0){r.gun.cooldown=r.gun.heat=0;r.gun.overheated=false;w.bullets.length=0;assert(w.fire(r));volleys++;projectiles+=w.bullets.length;assert(r.gun.ammo>=0);}
 const sequence=r.gun.sequence;assert(!w.fire(r));assert.equal(r.gun.sequence,sequence);
 assert.equal(family==='rifle'?projectiles:volleys,caps[level-1]);w.reset([r]);assert.equal(r.gun.ammo,caps[level-1]);
 if(family==='rifle'&&level>1){r.gun.ammo=1;w.bullets.length=0;assert(w.fire(r));assert.equal(w.bullets.length,1);assert.equal(r.gun.ammo,0);}
}
const supplies=new SupplyPickups(track),p=racer(),ai=racer(1);supplies.update(0,[p,ai]);assert.equal(supplies.items.length,6);
for(const item of supplies.items)assert(!track.hazards.some(h=>item.distance>=h.start&&item.distance<=h.end&&item.lateral>=h.inside-.5&&item.lateral<=h.outside+.5));
function item(kind,car=p.car){supplies.items.length=0;supplies.items.push({id:99,kind,x:car.x,z:car.z,distance:0,lateral:0,age:1});}
ai.car.x=1000;p.car.health=45;item('medical');supplies.update(.02,[p,ai]);assert.equal(p.car.health,75);assert.equal(supplies.items.length,0);
p.car.health=p.car.maxHealth;item('medical');supplies.update(.02,[p]);assert.equal(supplies.items.length,1);
p.gun.ammo=0;item('ammo');supplies.update(.02,[p]);assert.equal(p.gun.ammo,Math.ceil(p.gun.capacity*.35));
p.gun.ammo=p.gun.capacity-1;item('ammo');supplies.update(.02,[p]);assert.equal(p.gun.ammo,p.gun.capacity);
item('ammo');supplies.update(.02,[p]);assert.equal(supplies.items.length,1);
p.car.health=0;assert.equal(p.car.heal(100),0);item('medical');supplies.update(.02,[p]);assert.equal(supplies.items.length,1);
ai.car.health=50;item('medical',ai.car);supplies.update(.02,[p,ai]);assert.equal(ai.car.health,80);
ai.car.finished=true;ai.gun.ammo=0;item('ammo',ai.car);supplies.update(.02,[ai]);assert.equal(ai.gun.ammo,0);
supplies.restart();assert.equal(supplies.items.length,6);assert.equal(supplies.playerCollected,0);
supplies.items.length=0;for(let i=0;i<1000;i++)supplies.update(.1,[p]);assert.equal(supplies.items.length,0);
class Storage{data=new Map();fail=false;getItem(k){return this.data.get(k)??null;}setItem(k,v){if(this.fail)throw Error('disk');this.data.set(k,v);}}
const storage=new Storage();let prog=new RaceProgression(storage);assert(prog.available);assert(!prog.trackUnlocked('quarry'));assert(!prog.carUnlocked('jifeng'));assert.equal(prog.purchaseCar('jifeng'),'locked');
assert.equal(prog.settle(1,1,60,'quarry'),null);let reward=prog.settle(1,5,90);assert.deepEqual(reward.unlocks,[]);assert(!prog.trackUnlocked('quarry'));
storage.fail=true;assert.equal(prog.settle(2,3,80),null);assert(!prog.trackUnlocked('quarry'));storage.fail=false;
reward=prog.settle(2,3,80);assert(prog.trackUnlocked('quarry'));assert(prog.carUnlocked('jifeng'));assert(!prog.ownsCar('jifeng'));assert(prog.library.unlocked.pistol);assert(!prog.library.unlocked.grenade);assert(prog.pendingUnlock);const balance=prog.balance;
assert.deepEqual(prog.settle(2,3,80),reward);assert.equal(prog.balance,balance);const unseen=[...prog.career.unseen];prog=new RaceProgression(storage);assert(prog.pendingUnlock);
while(prog.pendingUnlock)assert(prog.acknowledgeUnlock());assert.deepEqual(prog.career.unseen,unseen);assert(prog.markSeen('track:quarry'));assert(!prog.career.unseen.includes('track:quarry'));
reward=prog.settle(3,4,75,'quarry');assert(!prog.library.unlocked.grenade);reward=prog.settle(4,3,70,'quarry');assert(!prog.library.unlocked.grenade);assert.deepEqual(reward.unlocks,['car:leiting','track:mountain']);
const raw=JSON.parse(storage.data.get('national-drift/harbor-progress-v1'));delete raw.career;storage.data.set('national-drift/harbor-progress-v1',JSON.stringify(raw));prog=new RaceProgression(storage);assert(prog.available);assert(prog.trackUnlocked('quarry'));assert.equal(prog.pendingUnlock.id,'track:mountain');assert(prog.trackUnlocked('mountain'));assert.equal(prog.balance,balance+240+360);
assert.equal(startLightState('countdown',2.9,0,false).redCount,1);assert.equal(startLightState('countdown',1.9,0,false).redCount,2);assert.equal(startLightState('countdown',.9,0,false).redCount,3);assert(startLightState('racing',0,.1,false).green);assert(!startLightState('racing',0,1,false).visible);
const {ammoDisplay}=load('AmmoDisplay');
for(const family of ['rifle','shotgun','grenade'])for(let level=1;level<=3;level++){
 const gun=newGun(level,family),unit=family==='rifle'?10:1;
 for(let ammo=0;ammo<=gun.capacity;ammo++){gun.ammo=ammo;const d=ammoDisplay(gun);assert.equal(d.unit,unit);assert.equal(d.cells,Math.ceil(gun.capacity/unit));assert(d.fill.every(v=>v>=0&&v<=1));assert(Math.abs(d.fill.reduce((sum,v,i)=>sum+v*Math.min(unit,gun.capacity-i*unit),0)-ammo)<1e-8);}
}
console.log('PASS finite ammo/supplies/career/lamps and every ammo gauge quantity at all 9 tiers.');
