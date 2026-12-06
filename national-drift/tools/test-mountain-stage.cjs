const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), compiled = path.join(root, 'temp/mountain-tests');
execFileSync(process.execPath, ['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',
    ...['RaceSession', 'RaceProgression'].map(n => path.join(root, 'assets/scripts', n + '.ts')),
    '--target', 'ES2017', '--module', 'commonjs', '--outDir', compiled, '--skipLibCheck']);
const { run, load } = require('./mountain-audit.cjs');
const { HarborTrack } = load('HarborTrack'), { RaceSession } = load('RaceSession'), { RaceProgression } = load('RaceProgression');
const { vehicles } = load('VehicleCatalog'), { achievements } = load('AchievementCatalog');
const { gripQuality, carMetrics, defaultLibrary } = load('EquipmentCatalog');
const bestTyres = defaultLibrary(); bestTyres.owned.slick = 3; bestTyres.selected.tires = 'slick';
assert(gripQuality(carMetrics(vehicles.gale, bestTyres).grip) < 1, 'GALE tyre upgrades must fit the shared comparison scale');
const track = new HarborTrack('mountain'), m = track.mountain;
assert.equal(track.laps, 3); assert.equal(track.hazards.length, 4);
assert(Math.abs(m.length - 663) < .01); assert(m.length + m.outerLength - (m.end - m.start) > 724);
assert.equal(track.widthAt((m.bridgeStart + m.bridgeEnd) / 2), 1.9);
for (const route of ['main', 'outer']) for (let d = m.start + 8; d < m.end - 8; d += .5) {
    const p = track.at(d, route), projected = track.project(p.x, p.z, d - .5, route);
    assert.equal(projected.route, route); assert(Math.abs(projected.distance - d) < .04);
}
// A nearby parallel hairpin must not move the checkpoint cursor to another section.
for (const turn of m.turns) {
    const p = track.at(turn.start), q = track.project(p.x, p.z, turn.end, 'main');
    assert(Math.abs(q.distance - turn.end) <= 20);
}
const realRuns = [];
for (const seed of [17, 81, 2026]) for (const vehicle of ['jifeng', 'leiting', 'gale']) {
    const result = run(vehicle, seed);
    assert(result.finished && result.time < 180, JSON.stringify(result));
    assert(result.routeCounts.main > 100 && result.routeCounts.outer > 100);
    assert.equal(result.stats.mountainRouteMask, 3);
    if (result.walls === 0) assert.equal(result.stats.mountainBridgePasses, 2);
    else assert(result.stats.mountainBridgePasses < 2, 'Physical bridge contacts must invalidate clean passage');
    realRuns.push(result);
}
// Keep the player parked: every AI completes all three laps, including alternate branches, without recovery teleports.
for (const seed of [17, 81, 2026]) {
    const race = new RaceSession(track); let state = seed;
    race.configureOpponents(vehicles.jifeng, () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296));
    // This section isolates navigation; combat destruction is verified separately.
    for (const r of race.racers) r.gun.level = 0;
    race.player.step = () => {};
    const epochs = race.racers.map(r => r.car.mudEpoch), branches = new Map();
    race.start();
    for (let n = 0; n < 220 * 60; n++) {
        race.step(1 / 60, { steer: 0, throttle: false, brake: false });
        for (const r of race.racers.slice(1)) if (r.car.trackDistance > m.start + 8 && r.car.trackDistance < m.end - 8) branches.set(r.car.trackRoute, true);
    }
    assert(branches.has('main') && branches.has('outer'));
    for (const r of race.racers.slice(1)) { assert(r.car.finished, JSON.stringify({ seed, id: r.id, d: r.car.trackDistance })); assert.equal(r.car.mudEpoch, epochs[r.id]); }
}
// Achievement counters use real drift state, reset the contiguous timer, and ignore shots for clean bridge scoring.
const counter = new RaceSession(track), car = counter.player;
car.trackDistance = m.turns[0].start + 10; car.drifting = true;
counter.updateMountainStats(.2, car.trackDistance); car.drifting = false; counter.updateMountainStats(.1, car.trackDistance);
assert.equal(counter.stats.mountainDriftMask, 0);
for (const zone of m.turns) { car.trackDistance = zone.start + 10; car.drifting = true; counter.updateMountainStats(.31, car.trackDistance); }
assert.equal(counter.stats.mountainDriftMask, 7);
const driftRace = new RaceSession(track);
driftRace.racers.slice(1).forEach(r => r.car.health = 0);
driftRace.phase = 'racing';
for (const zone of m.turns) {
    const c = driftRace.player, p = track.at(zone.start + 8);
    c.restart(zone.start + 8, 0); c.vx = p.tx * 15; c.vz = p.tz * 15; c.speed = 15;
    for (let n = 0; n < 30; n++) driftRace.step(1 / 60, { steer: .9, throttle: false, brake: true });
}
assert.equal(driftRace.stats.mountainDriftMask, 7, 'Each hairpin must allow a real contiguous drift');
function passage(lap, route, wall = false, recovery = false) {
    car.drifting = false; car.completedLaps = lap; car.trackRoute = route;
    car.trackDistance = m.start + .1; counter.updateMountainStats(.016, m.start - .1);
    car.trackDistance = m.bridgeStart + 1; counter.updateMountainStats(.016, car.trackDistance - .1);
    if (wall) car.wallContacts++;
    if (recovery) car.mudEpoch++;
    car.damage('bullet', 1); counter.updateMountainStats(.016, car.trackDistance - .1);
    car.trackDistance = m.end + 2.1; counter.updateMountainStats(.016, m.end + 1.9);
}
passage(0, 'main'); passage(0, 'outer'); assert.equal(counter.stats.mountainRouteMask, 1);
passage(1, 'outer'); passage(2, 'main', true); assert.equal(counter.stats.mountainBridgePasses, 1);
assert.equal(counter.stats.mountainRouteMask, 3);
counter.restart(); passage(0, 'main', false, true); assert.equal(counter.stats.mountainBridgePasses, 0);
assert.equal(counter.stats.mountainDriftMask, 0);
counter.supplies.update(0, counter.racers);
assert(counter.supplies.items.filter(item => item.distance > m.start && item.distance < m.end).length >= 2);
for (const item of counter.supplies.items.filter(i => i.distance > m.start && i.distance < m.end)) {
    const p = track.at(item.distance, 'outer'); assert(Math.hypot(item.x - p.x, item.z - p.z) < 3.3);
}
class Storage { data = new Map(); fail = false; getItem(k) { return this.data.get(k) ?? null; } setItem(k, v) { if (this.fail) throw Error('disk'); this.data.set(k, v); } }
const storage = new Storage(); let p = new RaceProgression(storage);
assert(!p.trackUnlocked('mountain')); assert.equal(p.settle(1, 1, 90, 'mountain'), null);
p.settle(1, 3, 50, 'harbor'); const quarry = p.settle(2, 3, 80, 'quarry');
assert(quarry.unlocks.includes('track:mountain')); assert(p.trackUnlocked('mountain')); assert(!p.carUnlocked('gale'));
const before = p.balance, full = { driftSeconds: 2, hits: 0, boosts: 0, healthRatio: 1, innerRoute: false, outerRoute: false,
    mountainDriftMask: 7, mountainBridgePasses: 2, mountainRouteMask: 3 };
storage.fail = true; assert.equal(p.settle(3, 1, 90, 'mountain', full), null); assert.equal(p.balance, before); assert(!p.carUnlocked('gale'));
storage.fail = false; const reward = p.settle(3, 1, 90, 'mountain', full);
assert.equal(reward.finish + reward.placing + reward.challenge + reward.achievementCoins, 1100);
assert.equal(p.balance, before + 1250); assert(reward.unlocks.includes('track:windmill')); assert(reward.unlocks.includes('car:sprint')); assert(!p.ownsCar('gale'));
assert.equal(p.trackProgress('mountain').trophyMask, 7); assert.equal(p.achievementsFor('mountain').filter(a => a.claimed).length, 4);
assert.deepEqual(p.settle(3, 5, 95, 'mountain', full), reward); assert.equal(p.balance, before + 1250);
p = new RaceProgression(storage); assert(p.available); assert.equal(p.balance, before + 1250);
const repeat = p.settle(4, 1, 89, 'mountain', full); assert.equal(repeat.challenge + repeat.achievementCoins, 0);
assert.equal(repeat.finish + repeat.placing, 500);
p.settle(5, 2, 91, 'mountain'); p.settle(6, 3, 92, 'mountain'); assert.equal(p.trackProgress('mountain').trophyMask, 7);
while(!p.carUnlocked('gale')||p.balance<vehicles.gale.price)p.settle(p.nextRaceId(),1,95,'mountain');assert.equal(vehicles.gale.price,5200); assert.equal(p.purchaseCar('gale'), 'bought');
assert(p.ownsCar('gale')); assert.equal(new RaceProgression(storage).selectedCar, 'gale');
// Old quarry podium accounts open the new stage without changing money, ownership, gear or records.
const fixture = JSON.parse(fs.readFileSync(path.join(root, 'tools/fixtures/progress-before-career-balance.json'), 'utf8'));
const old = new Storage(); old.setItem('national-drift/harbor-progress-v1', JSON.stringify(fixture));
const migrated = new RaceProgression(old); assert(migrated.available); assert(migrated.trackUnlocked('mountain'));
assert.equal(migrated.balance, fixture.balance); assert.deepEqual(migrated.library.selected,fixture.library.selected);for(const id of Object.keys(fixture.library.owned)){assert.equal(migrated.library.owned[id],fixture.library.owned[id]);assert.equal(migrated.library.unlocked[id],fixture.library.unlocked[id])} assert(!migrated.ownsCar('gale'));
while (migrated.pendingUnlock) assert(migrated.acknowledgeUnlock());
assert.equal(new RaceProgression(old).pendingUnlock, null);
assert.equal(achievements.filter(a => a.track === 'mountain').reduce((n, a) => n + a.coins, 0), 500);
fs.mkdirSync(path.join(root, 'output/balance'), { recursive: true });
fs.writeFileSync(path.join(root, 'output/balance/mountain-stage-audit.json'), JSON.stringify({
    mainLap: m.length, outerLap: m.length + m.outerLength - m.end + m.start, realRuns,
    threeAIGridsAllFinishedWithoutRecovery: true, countersAndSupplyChecks: true, oneTimePayout: 1250,
    repeatGold: 500, oldSaveMigration: true, failedSaveAtomic: true, purchaseAndReload: true }, null, 2));
console.log('PASS mountain geometry, 9 full physical races, both branches, 3 AI grids without teleporting, achievement boundaries, supplies, payouts, trophies, old saves, atomic persistence and paid GALE R.');
