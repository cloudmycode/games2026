const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const compiled = path.join(root, 'temp/balance-audit');
if (require.main === module) execFileSync(process.execPath, ['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',
    path.join(root, 'assets/scripts/RaceSession.ts'), path.join(root, 'assets/scripts/RaceProgression.ts'),
    '--target', 'ES2017', '--module', 'commonjs', '--outDir', compiled, '--skipLibCheck']);
const load = name => require(path.join(compiled, name + '.js'));
const { RaceSession } = load('RaceSession');
const { HarborTrack, clamp } = load('HarborTrack');
const { vehicles } = load('VehicleCatalog');
const { defaultLibrary, carMetrics } = load('EquipmentCatalog');
const { newGun, weaponPart } = (() => ({ ...load('GunBattle'), ...load('PartsCatalog') }))();
const profiles = {
    learning: { pace: .90, corner: 6.4, reaction: .20, gain: 1.6, delay: .65, fire: false },
    steady: { pace: 1, corner: 4.8, reaction: .10, gain: 1.85, delay: .22, fire: true },
    precise: { pace: 1, corner: 3.7, reaction: .05, gain: 1.95, delay: .1, fire: true },
};
function apply(race, vehicleId, library) {
    const vehicle = vehicles[vehicleId], car = race.player, metrics = carMetrics(vehicle, library);
    car.vehicle = vehicle; car.lateralGrip = metrics.grip / vehicle.grip; car.maxHealth = car.health = metrics.health;
    car.speedModifier = metrics.speed / 3.6 - vehicle.topSpeed; car.boostModifier = metrics.boost / 3.6 - vehicle.boostSpeed;
    car.acceleration = (1000 / 60) / metrics.acceleration; car.nitroDuration = metrics.nitro; car.mudRetention = metrics.wet;
    const weapon = library.selected.weapon;
    race.racers[0].gun = weapon ? newGun(library.owned[weapon], weapon) : newGun(0);
}
function pilot(race, profile) {
    let next = 0, input = { steer: 0, throttle: false, brake: false };
    return dt => {
        const car = race.player, track = race.track;
        next -= dt;
        if (next > 0) return input;
        next = profile.reaction;
        const at = track.at(car.trackDistance), future = track.at(car.trackDistance + 8 + car.speed * .55);
        const bend = Math.acos(clamp(at.tx * future.tx + at.tz * future.tz, -1, 1));
        let lane = 0;
        if (track.fork && car.trackDistance > track.fork.start - 24 && car.trackDistance < track.fork.end + 6) lane = 4.4;
        for (const hazard of track.hazards) {
            const gap = (hazard.start - car.trackDistance + track.length) % track.length;
            if ((gap < 23 || car.trackDistance >= hazard.start && car.trackDistance <= hazard.end + 2)
                && lane > hazard.inside - 1.2 && lane < hazard.outside + 1.2) {
                const choices = [-3.5, 0, 3.5].filter(l => track.laneClearance(car.trackDistance + 10, l) > 1.1
                    && (l < hazard.inside - 1.2 || l > hazard.outside + 1.2));
                if (choices.length) lane = choices.sort((a, b) => Math.abs(a - car.trackLateral) - Math.abs(b - car.trackLateral))[0];
            }
        }
        const ahead = track.at(car.trackDistance + Math.max(5, car.speed * .49));
        const heading = Math.atan2(ahead.x - ahead.tz * lane - car.x, car.z - ahead.z - ahead.tx * lane);
        const turn = Math.atan2(Math.sin(heading - car.heading), Math.cos(heading - car.heading));
        const pace = (car.vehicle.topSpeed + car.speedModifier) * profile.pace - profile.corner * clamp(bend / 1.35, 0, 1);
        const brake = car.speed > pace + 1 || car.speed > 13.7 && Math.abs(turn) > .50;
        input = { steer: clamp(turn * profile.gain, -1, 1), throttle: car.time >= profile.delay && !brake && car.speed < pace, brake };
        if (bend < .18 && car.speed > 10) race.activateNitro();
        const gun = race.racers[0].gun, range = weaponPart(gun.family, gun.level).range;
        const target = race.racers.slice(1).some(r => {
            const dx = r.car.x - car.x, dz = r.car.z - car.z;
            const forward = dx * Math.sin(car.heading) - dz * Math.cos(car.heading);
            return r.car.active && forward > 3 && forward < range - 1 && Math.abs(dx * Math.cos(car.heading) + dz * Math.sin(car.heading)) < 1.4;
        });
        race.setFiring(profile.fire && target);
        return input;
    };
}
function run(trackId, vehicleId, library, skill, seed = 17, solo = false, options = {}) {
    const original = Math.random; let state = seed;
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
    Math.random = random;
    try {
        const race = new RaceSession(new HarborTrack(trackId));
        race.configureOpponents(vehicles[vehicleId], random, !!options.unarmedStart); apply(race, vehicleId, library);
        if (options.unarmedStart) race.racers[0].gun.level = 0;
        if (solo) for (const r of race.racers.slice(1)) r.car.health = 0;
        const drive = pilot(race, profiles[skill]);
        race.start(); let wallHits = 0, mudSeconds = 0, hit = null;
        for (let n = 0; n < (options.maxSeconds ?? 240) * 60 && race.phase !== 'finished'; n++) {
            race.step(1 / 60, drive(1 / 60));
            if (race.player.lastHit !== hit) { hit = race.player.lastHit; if (hit?.cause === 'wall') wallHits++; }
            if (race.player.onMud) mudSeconds += 1 / 60;
        }
        const car = race.player;
        return { track: trackId, vehicle: vehicleId, skill, seed, solo, finished: car.finished, place: race.standings.findIndex(r => r.id === 0) + 1,
            seconds: +car.time.toFixed(3), health: car.health, healthRatio: car.health / car.maxHealth, wallHits, mudSeconds: +mudSeconds.toFixed(2),
            stats: { ...race.stats, hits: race.weapons.playerHits, healthRatio: car.health / car.maxHealth },
            ai: race.racers.slice(1).map(r => ({ id: r.id, elite: r.elite, car: r.car.vehicle.id, finish: r.car.finished, time: +r.car.time.toFixed(2), hp: r.car.health })) };
    } finally { Math.random = original; }
}
function library(kit) {
    const lib = defaultLibrary();
    for (const [slot, id, level] of kit) { lib.selected[slot] = id; lib.owned[id] = level; lib.unlocked[id] = true; }
    return lib;
}
module.exports = { run, library, apply, pilot, profiles, load };
if (require.main === module) {
    const rows = [], configurations = [
        ['stock', 'feiyan', []], ['sport1', 'feiyan', [['tires', 'sport', 1]]],
        ['sport2+steel', 'feiyan', [['tires', 'sport', 2], ['armor', 'steel', 1]]],
        ['rs+sport2+steel', 'jifeng', [['tires', 'sport', 2], ['armor', 'steel', 1]]],
    ];
    for (const track of ['harbor', 'quarry']) for (const skill of ['learning', 'steady']) for (const [kit, vehicle, parts] of configurations) {
        const row = { kit, ...run(track, vehicle, library(parts), skill, 17) }; rows.push(row);
        console.log(JSON.stringify({ track, skill, kit, finished: row.finished, place: row.place, seconds: row.seconds, hp: row.health, wallHits: row.wallHits }));
    }
    for (const track of ['harbor', 'quarry']) for (const [kit, vehicle, parts] of configurations.slice(0, 3)) {
        const row = { kit, ...run(track, vehicle, library(parts), 'steady', 17, true) }; rows.push(row);
        console.log(JSON.stringify({ track, solo: true, kit, seconds: row.seconds, hp: row.health, wallHits: row.wallHits }));
    }
    const target = process.argv[2] || path.join(root, 'temp/balance-baseline.json');
    fs.writeFileSync(target, JSON.stringify(rows, null, 2));
}
