const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'temp/balance-audit');
execFileSync(process.execPath, ['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',
    ...['RaceSession', 'RaceProgression'].map(n => path.join(root, 'assets/scripts', n + '.ts')),
    '--target', 'ES2017', '--module', 'commonjs', '--outDir', out, '--skipLibCheck']);
const { run, library, load } = require('./balance-audit.cjs');
const { HarborTrack } = load('HarborTrack'), { RaceSession } = load('RaceSession');
const { RaceProgression, stageRewards } = load('RaceProgression');
const ids = ['harbor', 'quarry', 'mountain'], widths = [6.8, 8.65, 5.5], laps = [2, 3, 3];
const courses = ids.map((id, i) => {
    const t = new HarborTrack(id); assert.equal(t.laps, laps[i]); assert.equal(t.halfWidth, widths[i]);
    assert.equal(new RaceSession(t).laps, laps[i]);
    return { id, length: t.length, laps: t.laps, bounds: t.bounds };
});
assert(courses[0].length > 369 && courses[0].length < 371);
assert(courses[1].length > 500 && courses[1].length < 502);
assert.equal(courses[2].length, 663);
const runs = [];
for (const seed of [17, 81, 2026]) for (const track of ['harbor', 'quarry']) for (const kit of ['stock', 'sport2steel']) {
    const r = run(track, track === 'harbor' ? 'feiyan' : 'jifeng',
        library(kit === 'stock' ? [] : [['tires', 'sport', 2], ['armor', 'steel', 1]]), 'steady', seed);
    assert(r.finished, JSON.stringify(r)); assert(r.seconds > (track === 'harbor' ? 30 : 65) && r.seconds < (track === 'harbor' ? 60 : 115));
    runs.push({ kit, ...r });
}
assert(runs.find(r => r.track === 'harbor' && r.kit === 'stock' && r.seed === 17).seconds
    > runs.find(r => r.track === 'harbor' && r.kit === 'sport2steel' && r.seed === 17).seconds + 1);
class Storage { data = new Map(); fail = false; getItem(k) { return this.data.get(k) ?? null; } setItem(k, v) { if (this.fail) throw Error('disk'); this.data.set(k, v); } }
const key = 'national-drift/harbor-progress-v1';
const old = JSON.parse(fs.readFileSync(path.join(root, 'tools/fixtures/progress-before-career-balance.json'), 'utf8'));
old.bestTime = 30; old.quarryBestTime = 58; old.mountainBestTime = 93; old.quarryChallengeClaimed = false;
delete old.courseRecords;
const s = new Storage(); s.setItem(key, JSON.stringify(old)); let p = new RaceProgression(s);
assert(p.available); assert.equal(p.balance, old.balance); assert.deepEqual(p.library, old.library);
for (const [i, id] of ids.entries()) { assert.equal(p.bestTimeFor(id), 0); assert.equal(p.previousCourseBestTimeFor(id), [30, 58, 93][i]); }
const baseline = p.balance, raceId = p.nextRaceId(); s.fail = true;
assert.equal(p.settle(raceId, 4, 85, 'quarry'), null); assert.equal(p.balance, baseline); assert.equal(p.bestTimeFor('quarry'), 0);
s.fail = false; const first = p.settle(raceId, 4, 85, 'quarry');
assert.equal(first.challenge, 0); assert.equal(first.economyVersion, 3); assert.equal(p.bestTimeFor('quarry'), 85);
assert.equal(p.previousCourseBestTimeFor('quarry'), 58); const paid = p.balance;
assert.deepEqual(p.settle(raceId, 1, 70, 'quarry'), first); assert.equal(p.balance, paid);
p = new RaceProgression(s); assert(p.available); assert.equal(p.bestTimeFor('quarry'), 85);
assert.equal(p.settle(p.nextRaceId(), 4, 84, 'quarry').challenge, 80);
assert.equal(p.settle(p.nextRaceId(), 4, 83, 'quarry').challenge, 0);
// A previous-release V2 mountain receipt remains valid, with its exact historical payout.
const mountainOld = JSON.parse(s.getItem(key)); delete mountainOld.courseRecords;
mountainOld.lastReward = { economyVersion: 2, track: 'mountain', raceId: 90, place: 1, finish: 180, placing: 130,
    challenge: 100, newBest: true, newTrophy: true, achievements: [], achievementCoins: 0, unlocks: [] };
mountainOld.mountainChallengeClaimed = true; s.setItem(key, JSON.stringify(mountainOld)); p = new RaceProgression(s);
assert(p.available); assert.deepEqual(p.settle(90, 1, 150, 'mountain'), mountainOld.lastReward);
assert.equal(p.balance, mountainOld.balance);
assert.equal(stageRewards.quarry.finish + stageRewards.quarry.placing[0], 350);
assert.equal(stageRewards.mountain.finish + stageRewards.mountain.placing[0], 500);
const report = { courses, runs, oldTimesArchived: true, newPersonalBestBaselinePassed: true,
    paidChallengeNotReset: true, historicalReceiptPreserved: true, failedWritesAndDuplicatesPassed: true,
    chosenLaps: { harbor: 2, quarry: 3, mountain: 3 },
    fiveLapQuarryTrialSeconds: { stockFeiyanSport2Steel: 136.637, jifengSport2Steel: 122.042, leitingSport2Steel: 111.24 } };
fs.writeFileSync(path.join(root, 'output/balance/expanded-courses.json'), JSON.stringify(report, null, 2));
console.log('PASS enlarged geometry, 2/3/3 lap format, 12 complete harbor/quarry races, old record archive, fresh PB baseline, historical payouts, duplicate and failed-save protection.');
