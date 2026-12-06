const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'temp/tutorial-tests');
execFileSync(process.execPath, ['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',
    path.join(root, 'assets/scripts/DrivingTutorial.ts'), path.join(root, 'assets/scripts/RaceSession.ts'),
    '--target', 'ES2017', '--module', 'commonjs', '--outDir', out, '--skipLibCheck']);
const { DrivingTutorial } = require(path.join(out, 'DrivingTutorial.js'));
const { RaceSession } = require(path.join(out, 'RaceSession.js'));
const { HarborTrack } = require(path.join(out, 'HarborTrack.js'));
class Storage { data = new Map(); fail = false; getItem(k) { if (this.fail) throw Error('storage'); return this.data.get(k) ?? null; } setItem(k,v) { if (this.fail) throw Error('storage'); this.data.set(k,v); } }
const store = new Storage(), tutorial = new DrivingTutorial(store, false);
assert.equal(tutorial.stage, null); assert(tutorial.offer()); assert.equal(tutorial.stage, 'welcome');
tutorial.start(); assert.equal(tutorial.stage, 'drive');
assert(new DrivingTutorial(store, false).offer(), 'Interrupted practice must be offered again on reload');
const car = { speed: 0, energy: 0, drifting: false, boost: 0 };
for (let i = 0; i < 120; i++) tutorial.step(1/60, car, true, true);
assert.equal(tutorial.stage, 'drive'); car.speed = 8;
for (let i = 0; i < 40; i++) tutorial.step(1/60, car, true, true);
assert.equal(tutorial.stage, 'brake'); car.drifting = true; car.energy = 4;
for (let i = 0; i < 16; i++) tutorial.step(1/60, car, false, true);
assert.equal(tutorial.stage, 'nitro'); assert.equal(car.energy, 100);
car.boost = 2; tutorial.step(1/60, car, false, false); assert.equal(tutorial.stage, 'fire');
for (let i = 0; i < 60; i++) tutorial.step(1/60, car, false, false, false);
assert.equal(tutorial.stage, 'fire');
for (let i = 0; i < 22; i++) tutorial.step(1/60, car, false, false, true);
assert.equal(tutorial.stage, 'complete'); tutorial.dismiss(); assert.equal(tutorial.stage, null); assert(!tutorial.offer());
const skippedStore = new Storage(), skipped = new DrivingTutorial(skippedStore, false); skipped.offer(); skipped.dismiss();
assert(!new DrivingTutorial(skippedStore, false).offer());
const unavailable = new Storage(); unavailable.fail = true; const fallback = new DrivingTutorial(unavailable, false);
assert(fallback.offer()); fallback.dismiss(); assert(!fallback.offer()); fallback.start(); assert.equal(fallback.stage, 'drive');
const track = new HarborTrack(), practice = new RaceSession(track, true); practice.start();
const ammo = practice.racers[0].gun.ammo; practice.setFiring(true); practice.step(1/60,{steer:0,throttle:false,brake:false});
assert(practice.racers[0].gun.sequence > 0); assert(practice.racers[0].gun.ammo < ammo); assert(practice.weapons.bullets.length > 0);
assert(!practice.player.damage('grenade',999)); assert.equal(practice.racers.length,1);
const normal = new RaceSession(track); assert.equal(normal.racers[0].gun.ammo,ammo); assert(!normal.activateFire());
console.log('PASS first-offer persistence, skip/complete/replay, four action gates, short live-fire interval, unavailable storage, safe isolated practice ammo and normal race start gate.');
