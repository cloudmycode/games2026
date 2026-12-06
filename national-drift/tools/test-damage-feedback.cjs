const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'temp/damage-feedback-tests');
execFileSync(process.execPath, ['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',
    path.join(root, 'assets/scripts/GunBattle.ts'), '--target', 'ES2017', '--module', 'commonjs', '--outDir', out, '--skipLibCheck']);
const { DrivingSimulation } = require(path.join(out, 'DrivingSimulation.js'));
const { HarborTrack } = require(path.join(out, 'HarborTrack.js'));
const { weaponPart } = require(path.join(out, 'PartsCatalog.js'));
const { GunBattle, newGun } = require(path.join(out, 'GunBattle.js'));
const track = new HarborTrack();
for (const [cause, amount] of Object.entries({ wall: 10, collision: 15, spikes: 20, bullet: 5, grenade: 24, flame: 2 })) {
    const car = new DrivingSimulation(track, 1); let calls = 0;
    car.onImpact = () => { calls++; assert.equal(car.health, 100 - amount); assert.equal(car.lastHit.cause, cause); };
    assert(car.damage(cause)); assert.equal(calls, 1);
}
const protectedCar = new DrivingSimulation(track, 1); let protectedCalls = 0;
protectedCar.onImpact = () => protectedCalls++;
assert(protectedCar.damage('spikes')); assert(!protectedCar.damage('spikes')); assert.equal(protectedCalls, 1);
protectedCar.recover(); assert(!protectedCar.damage('wall')); assert(!protectedCar.damage('collision')); assert.equal(protectedCalls, 1);
for (const amount of [0, -1, NaN, Infinity]) assert(!protectedCar.damage('bullet', amount));
assert.equal(protectedCalls, 1); protectedCar.heal(20); assert.equal(protectedCalls, 1);
const immune = new DrivingSimulation(track, 1, false); immune.onImpact = () => { throw Error('Practice should not vibrate'); };
for (const cause of ['wall', 'collision', 'spikes', 'bullet', 'grenade', 'flame']) assert(!immune.damage(cause));
const lethal = new DrivingSimulation(track, 1); lethal.health = 3; let deathCalls = 0;
lethal.onImpact = () => deathCalls++; assert(lethal.damage('bullet', 20)); assert.equal(lethal.health, 0); assert.equal(deathCalls, 1);
assert(!lethal.damage('grenade', 20)); assert.equal(deathCalls, 1);
const finished = new DrivingSimulation(track, 1); finished.finished = true; finished.onImpact = () => { throw Error('Finished cars do not vibrate'); };
assert(!finished.damage('bullet', 5));

// Exercise the actual hazard and projectile paths, beyond direct damage calls.
const spikes = track.hazards.find(h => h.kind === 'spikes'), victim = new DrivingSimulation(track, 1);
victim.restart((spikes.start + spikes.end) / 2, (spikes.inside + spikes.outside) / 2);
let punctureCalls = 0; victim.onImpact = () => punctureCalls++;
victim.step(1 / 60, { steer: 0, throttle: false, brake: false });
assert.equal(victim.health, 80); assert.equal(punctureCalls, 1);
victim.step(1 / 60, { steer: 0, throttle: false, brake: false }); assert.equal(punctureCalls, 1);
const shooter = { id: 1, car: new DrivingSimulation(track, 1), gun: newGun(1, 'rifle') };
const target = { id: 0, car: new DrivingSimulation(track, 1), gun: newGun() };
Object.assign(shooter.car, { x: 0, z: 0, heading: 0 }); Object.assign(target.car, { x: 0, z: -8, heading: 0 });
let bulletCalls = 0; target.car.onImpact = () => bulletCalls++;
const battle = new GunBattle(); assert(battle.fire(shooter));
for (let i = 0; i < 30; i++) battle.update(1 / 60, [target, shooter], false, false);
assert.equal(target.car.health, 100 - weaponPart('rifle', 1).damage); assert.equal(bulletCalls, 1);
const report = { damageTypes: ['wall', 'collision', 'spikes', 'bullet', 'grenade', 'flame'], actualSpikeAndBulletPaths: true,
    blockedDamageSilent: true, healingSilent: true, fatalHitOnce: true, practiceAndFinishedSilent: true };
fs.mkdirSync(path.join(root, 'output/review'), { recursive: true });
fs.writeFileSync(path.join(root, 'output/review/damage-feedback-check.json'), JSON.stringify(report, null, 2));
console.log('PASS all 6 damage types, real spike/projectile contacts, fatal hit once; blocked/invalid damage, healing, practice and finished cars produce no feedback.');
