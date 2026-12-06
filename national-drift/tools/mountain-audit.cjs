const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = name => require(path.join(root, 'temp/mountain-tests', name + '.js'));
const { RaceSession } = load('RaceSession');
const { HarborTrack, clamp } = load('HarborTrack');
const { vehicles } = load('VehicleCatalog');
const { carMetrics, defaultLibrary } = load('EquipmentCatalog');
function pilot(race, routes = ['main', 'outer', 'main']) {
    return () => {
        const car = race.player, track = race.track, route = routes[car.completedLaps % routes.length];
        const at = track.at(car.trackDistance, route), future = track.at(car.trackDistance + 8 + car.speed * .54, route);
        const bend = Math.acos(clamp(at.tx * future.tx + at.tz * future.tz, -1, 1));
        const ahead = track.at(car.trackDistance + 5 + car.speed * .28, route);
        const heading = Math.atan2(ahead.x - car.x, car.z - ahead.z);
        const turn = Math.atan2(Math.sin(heading - car.heading), Math.cos(heading - car.heading));
        const m = track.mountain;
        let pace = Math.min(car.vehicle.topSpeed + car.speedModifier, 21 - 10 * clamp(bend / .9, 0, 1));
        if (route === 'main' && car.trackDistance > m.start - 3 && car.trackDistance < m.bridgeEnd + 3) pace = Math.min(pace, 7.2);
        return { steer: clamp(turn / .55, -1, 1), throttle: car.speed < pace - .12, brake: car.speed > pace + 1 };
    };
}
function run(vehicle = 'jifeng', seed = 17, solo = false, routes) {
    const old = Math.random; let state = seed;
    Math.random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
    try {
        const track = new HarborTrack('mountain'), race = new RaceSession(track);
        race.configureOpponents(vehicles[vehicle]);
        const car = race.player, lib = defaultLibrary();
        lib.owned.sport = 2; lib.selected.tires = 'sport'; lib.owned.steel = 1; lib.selected.armor = 'steel';
        const metrics = carMetrics(vehicles[vehicle], lib);
        car.vehicle = vehicles[vehicle]; car.lateralGrip = metrics.grip / car.vehicle.grip;
        car.maxHealth = car.health = metrics.health; car.acceleration = 1000 / 60 / metrics.acceleration;
        car.speedModifier = metrics.speed / 3.6 - car.vehicle.topSpeed;
        if (solo) race.racers.slice(1).forEach(r => r.car.health = 0);
        const drive = pilot(race, routes), routeCounts = { main: 0, outer: 0 };
        race.start();
        for (let n = 0; n < 240 * 60 && race.phase !== 'finished'; n++) {
            race.step(1 / 60, drive());
            if (car.trackDistance > track.mountain.start + 8 && car.trackDistance < track.mountain.end - 8) routeCounts[car.trackRoute]++;
        }
        return { vehicle, seed, solo, phase: race.phase, finished: car.finished, place: race.standings.findIndex(r => r.id === 0) + 1,
            time: +car.time.toFixed(2), hp: car.health, walls: car.wallContacts, recoveries: car.mudEpoch - 1,
            gate: car.nextGate, laps: car.completedLaps, distance: +car.trackDistance.toFixed(2), routeCounts, stats: race.stats,
            ai: race.racers.slice(1).map(r => ({ id: r.id, elite: r.elite, vehicle: r.car.vehicle.id, finished: r.car.finished,
                time: +r.car.time.toFixed(2), hp: r.car.health, walls: r.car.wallContacts, recoveries: r.car.mudEpoch - 1,
                gate: r.car.nextGate, laps: r.car.completedLaps, distance: +r.car.trackDistance.toFixed(2), route: r.car.trackRoute })) };
    } finally { Math.random = old; }
}
module.exports = { run, pilot, load };
if (require.main === module) {
    const m = new HarborTrack('mountain').mountain;
    console.log(JSON.stringify({ length: m.length, outerLap: m.length + m.outerLength - (m.end - m.start), start: m.start, end: m.end, bridgeStart: m.bridgeStart, bridgeEnd: m.bridgeEnd, turns: m.turns }));
    for (const solo of [true, false]) for (const vehicle of ['jifeng', 'leiting', 'gale']) console.log(JSON.stringify(run(vehicle, 17, solo)));
}
