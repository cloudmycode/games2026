const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]),load=n=>require(path.join(root,n+'.js'));
const {RaceProgression}=load('RaceProgression'),{achievements,validAchievements}=load('AchievementCatalog'),{RaceSession}=load('RaceSession'),{HarborTrack}=load('HarborTrack');
class Storage{data=new Map();fail=false;getItem(k){return this.data.get(k)??null;}setItem(k,v){if(this.fail)throw Error('disk');this.data.set(k,v);}}
const storage=new Storage();let p=new RaceProgression(storage);
const full={driftSeconds:3,hits:6,boosts:2,healthRatio:.70,innerRoute:true,outerRoute:true};
let receipt=p.settle(1,3,75,'harbor',full);assert.equal(receipt.achievementCoins,180);assert.equal(p.balance,215+180);assert.equal(p.achievementsFor('harbor').filter(a=>a.claimed).length,3);
const paid=p.balance;assert.deepEqual(p.settle(1,1,60,'harbor',full),receipt);assert.equal(p.balance,paid);
receipt=p.settle(2,1,70,'harbor',full);assert.deepEqual(receipt.achievements,['harbor.gold']);assert.equal(receipt.achievementCoins,120);
p=new RaceProgression(storage);assert.equal(p.achievementsFor('harbor').filter(a=>a.claimed).length,4);const before=p.balance;
storage.fail=true;assert.equal(p.settle(3,1,90,'quarry',full),null);assert.equal(p.balance,before);assert(p.achievementsFor('quarry').every(a=>!a.claimed));storage.fail=false;
receipt=p.settle(3,1,90,'quarry',full);assert.equal(receipt.achievementCoins,400);assert.equal(p.balance,before+350+400+150);assert.equal(p.achievementsFor('quarry').filter(a=>a.claimed).length,4);
receipt=p.settle(4,1,89,'quarry',full);assert.equal(receipt.achievementCoins,0);assert.deepEqual(receipt.achievements,[]);
assert.equal(validAchievements(['made-up']),false);assert.equal(validAchievements(['harbor.finish','harbor.finish']),false);assert.equal(achievements.length,32);
const invalid=new RaceProgression(new Storage());receipt=invalid.settle(1,1,80,'harbor',{...full,hits:NaN});assert.equal(receipt.achievementCoins,0);assert.equal(invalid.balance,250);
const old=new Storage(),legacy=new RaceProgression(old);legacy.settle(1,3,90);const raw=JSON.parse(old.getItem('national-drift/harbor-progress-v1'));delete raw.achievements;delete raw.lastReward.achievements;delete raw.lastReward.achievementCoins;old.setItem('national-drift/harbor-progress-v1',JSON.stringify(raw));const migrated=new RaceProgression(old);assert(migrated.available);assert.equal(migrated.balance,215);assert(migrated.achievementsFor('harbor').every(a=>!a.claimed));
const harbor=new RaceSession(new HarborTrack()),quarry=new RaceSession(new HarborTrack('quarry'));assert.equal(harbor.track.hazards.length,2);assert.equal(quarry.track.hazards.length,4);assert(quarry.racers.slice(1).every(r=>r.car.maxHealth===118));assert(quarry.racers.some(r=>r.gun.family==='grenade'));assert(quarry.racers.some(r=>r.gun.level===2));
quarry.stats.driftSeconds=5;quarry.stats.innerRoute=true;quarry.weapons.playerHits=7;quarry.restart();assert.equal(quarry.stats.driftSeconds,0);assert(!quarry.stats.innerRoute);assert.equal(quarry.weapons.playerHits,0);
for(const race of [harbor,quarry]){race.start();for(let i=0;i<60*100;i++)race.step(1/60,{steer:0,throttle:false,brake:false});const finished=race.racers.slice(1).filter(r=>r.car.finished).length;const wrecked=race.racers.slice(1).filter(r=>r.car.destroyed).length;assert(finished>0,'No AI could complete '+race.track.id);console.log(race.track.id,{finished,wrecked,remaining:4-finished-wrecked});}
console.log('PASS thirty-two achievement definitions and original eight achievement gates, automatic one-time rewards, duplicate receipts, atomic failure, migration, invalid stats, reset and playable harder stage 2.');
