import { WeaponFamily } from './WeaponCatalog';
import { DriveInput, DrivingSimulation } from './DrivingSimulation';
import { clamp, HarborTrack, trackOrder } from './HarborTrack';
import { GunBattle, GunState, newGun } from './GunBattle';
import { SupplyPickups } from './SupplyPickups';
import { defaultVehiclePaint, opponentGrade, Vehicle, VehiclePaintId, vehiclePaints, vehiclePerformanceTiers, vehicles } from './VehicleCatalog';
import { carMetrics, defaultLibrary, gearById, GearLibrary } from './EquipmentCatalog';
import { Loadout } from './PartsCatalog';
import { explosionDuration } from './ExplosionMotion';
import { RoadRoute } from './MountainRoad';

export type RacePhase = 'ready' | 'countdown' | 'racing' | 'paused' | 'wrecked' | 'finished';

const wreckDelay = explosionDuration;

const entries = [
    { name: '你 · 飞燕 S', color: '#d3e7a6', grid: -8.6, lane: -2.4, pace: 0, delay: 0 },
    { name: '蓝湾', color: '#65b7e1', grid: -2.8, lane: -2.4, pace: 17.7, delay: .22 },
    { name: '赤隼', color: '#ef8069', grid: -2.8, lane: 2.4, pace: 18.8, delay: .38 },
    { name: '金砂', color: '#ecc168', grid: -8.6, lane: 2.4, pace: 17.9, delay: .15 },
    { name: '紫电', color: '#b299e1', grid: -14.4, lane: 0, pace: 18.1, delay: .29 },
];

export interface Racer {
    elite: boolean;
    loadout: Loadout;
    id: number;
    name: string;
    color: string;
    car: DrivingSimulation;
    gun: GunState;
}

interface Opponent {
    racer: Racer;
    lane: number;
    thinkIn: number;
    stalled: number;
    route: RoadRoute; routeLap: number; waiting: boolean;
}

const lanes = [-3.35, 0, 3.35];
const stopLanes = [-5, -2.5, 0, 2.5, 5];
const bumperOffsets = [-.87, .87];

function angleBetween(a: number, b: number): number {
    return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

export class RaceSession {
    readonly stats = { driftSeconds: 0, boosts: 0, innerRoute: false, outerRoute: false,
        mountainDriftMask: 0, mountainBridgePasses: 0, mountainRouteMask: 0,
        suppliesCollected: 0, wallContacts: 0, snowBridgePasses: 0 };
    private readonly mountainDriftTimers = [0, 0, 0];
    private readonly mountainPasses = new Set<number>();
    private mountainEntry: { lap: number; route: RoadRoute; walls: number; dirty: boolean; epoch: number } | null = null;
    private snowEntry: { lap: number; walls: number; epoch: number } | null = null;
    private readonly snowPasses = new Set<number>();
    readonly supplies: SupplyPickups;
    readonly laps: number;
    readonly racers: Racer[];
    readonly player: DrivingSimulation;
    phase: RacePhase = 'ready';
    countdown = 3;
    private finalLapAt: number | null = null;
    readonly weapons = new GunBattle();
    private firing = false;
    private wreckRemaining = 0;

    private readonly opponents: Opponent[];
    private lastContacts = new Set<number>();
    private contacts = new Set<number>();
    private pausedPhase: 'countdown' | 'racing' = 'racing';
    private opponentsReady = false;
    private opponentSetup = '';
    private opponentsUnarmed = false;
    private opponentPace = .9;

    constructor(readonly track: HarborTrack, readonly practice = false) {
        this.supplies = new SupplyPickups(track);
        this.laps = practice ? Number.MAX_SAFE_INTEGER : track.laps;
        this.racers = (practice ? entries.slice(0, 1) : entries).map(({ name, color }, id) => ({
            id, name, color, elite: false, loadout: { tires: 0, armor: 0, weapon: 1 }, car: new DrivingSimulation(track, this.laps, !practice),
            gun: newGun(),
        }));
        this.player = this.racers[0].car;
        if (track.id === 'quarry' && !practice) for (const racer of this.racers.slice(1)) {
            racer.car.speedModifier = .7; racer.car.acceleration = 9.5;
            racer.car.maxHealth = racer.car.health = 118;
            racer.gun = racer.id === 4 ? newGun(1, 'grenade') : racer.id === 2 ? newGun(1, 'shotgun') : newGun(2, 'rifle');
        }
        this.opponents = this.racers.slice(1).map(racer => ({ racer, lane: 0, thinkIn: 0, stalled: 0, route: 'main', routeLap: -1, waiting: false }));
        this.restart();
    }

    restart(): void {
        this.opponentsReady = false;
        Object.assign(this.stats, { driftSeconds: 0, boosts: 0, innerRoute: false, outerRoute: false,
            mountainDriftMask: 0, mountainBridgePasses: 0, mountainRouteMask: 0,
            suppliesCollected: 0, wallContacts: 0, snowBridgePasses: 0 });
        this.snowEntry = null; this.snowPasses.clear();
        this.mountainDriftTimers.fill(0); this.mountainPasses.clear(); this.mountainEntry = null;
        this.supplies.restart();
        if (this.practice) this.supplies.items.length = 0;
        this.phase = 'ready';
        this.countdown = 3;
        this.finalLapAt = null;
        this.wreckRemaining = 0;
        this.lastContacts.clear();
        this.contacts.clear();
        this.firing = false;
        this.weapons.reset(this.racers);
        for (const { id, car } of this.racers) {
            car.restart(entries[id].grid, this.practice ? 0 : entries[id].lane);
        }
        for (const driver of this.opponents) {
            driver.lane = entries[driver.racer.id].lane;
            driver.thinkIn = 0;
            driver.stalled = 0;
            driver.route = 'main'; driver.routeLap = -1; driver.waiting = false;
        }
    }

    configureOpponents(player: Vehicle, random: () => number = Math.random, unarmed = false,
        _unlocked: readonly Vehicle['id'][] = [player.id], equipped: GearLibrary = defaultLibrary()): void {
        // Ownership/eligibility must never silently change the grid for an equipped car.
        const setup = player.id + ':' + (player.paint ?? defaultVehiclePaint[player.id]) + ':' + JSON.stringify(equipped);
        if (this.practice || this.opponentsReady && this.opponentSetup === setup && this.opponentsUnarmed === unarmed) return;
        this.opponentsReady = true; this.opponentSetup = setup; this.opponentsUnarmed = unarmed;
        const stage = trackOrder.indexOf(this.track.id);
        this.opponentPace = unarmed ? .79 : [.86, .84, .87, .90, .92, .94, .96, .98][stage];
        const pool = stage === 0 ? [player] : vehiclePerformanceTiers.map(id => vehicles[id]).filter(v => v.grade === opponentGrade(player.grade));
        const paints = (Object.keys(vehiclePaints) as VehiclePaintId[]).filter(id => id !== (player.paint ?? defaultVehiclePaint[player.id]));
        const elite = 1 + Math.min(3, Math.floor(random() * 4));
        const playerGun = equipped.selected.weapon;
        const weaponLevel = unarmed || !playerGun ? 0 : Math.min(equipped.owned[playerGun], stage < 4 ? 1 : 2);
        for (const racer of this.racers.slice(1)) {
            racer.elite = racer.id === elite;
            const paint = paints.splice(Math.min(paints.length - 1, Math.floor(random() * paints.length)), 1)[0];
            const model = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
            racer.car.vehicle = { ...model, paint, color: vehiclePaints[paint].color };
            racer.color = racer.car.vehicle.color; racer.name = entries[racer.id].name + ' · ' + model.name;
            const library = defaultLibrary(), tire = equipped.selected.tires;
            library.selected.tires = library.selected.armor = library.selected.weapon = null;
            for (const slot of ['tires', 'armor', 'nitro'] as const) {
                const id = equipped.selected[slot];
                if (!id) continue;
                library.owned[id] = Math.min(equipped.owned[id], unarmed ? 1 : stage < 3 ? 1 : 2);
                library.unlocked[id] = true; library.selected[slot] = id;
            }
            const roster: readonly WeaponFamily[] = stage >= 4 ? ['sniper', 'flame', 'rocket', 'minigun']
                : stage >= 2 ? ['rifleB', 'shotgun', 'lmg', 'grenade'] : ['pistol', 'smg', 'rifle', 'shotgun'];
            const family = roster[racer.id - 1];
            const gunLevel = weaponLevel;
            library.owned[family] = gunLevel; library.selected.weapon = family; library.unlocked[family] = true;
            const metrics = carMetrics(model, library), car = racer.car;
            car.speedModifier = metrics.speed / 3.6 - model.topSpeed; car.boostModifier = metrics.boost / 3.6 - model.boostSpeed;
            car.acceleration = (1000 / 60) / metrics.acceleration; car.lateralGrip = metrics.grip / model.grip;
            car.mudRetention = metrics.wet; car.maxHealth = car.health = metrics.health; car.nitroDuration = metrics.nitro;
            racer.gun = newGun(gunLevel, family);
            racer.loadout = { tires: tire ? gearById(tire)!.variant : 0,
                armor: library.selected.armor ? gearById(library.selected.armor)!.variant : 0, weapon: gunLevel };
        }
    }

    start(): void {
        if (this.phase === 'ready') this.phase = this.practice ? 'racing' : 'countdown';
    }

    pause(): void {
        if (this.phase !== 'countdown' && this.phase !== 'racing') return;
        this.pausedPhase = this.phase;
        this.phase = 'paused';
        this.firing = false;
    }

    resume(): void {
        if (this.phase === 'paused') this.phase = this.pausedPhase;
    }

    activateNitro(): boolean {
        const activated = this.phase === 'racing' && this.player.activateNitro();
        if (activated) this.stats.boosts++;
        return activated;
    }

    setFiring(held: boolean): void { this.firing = held && this.phase === 'racing'; }

    activateFire(): boolean {
        return this.phase === 'racing' && this.weapons.fire(this.racers[0]);
    }

    step(dt: number, input: DriveInput): void {
        if (this.phase === 'finished') {
            this.weapons.decay(dt);
            this.weapons.bullets.length = 0;
            for (const { gun } of this.racers) gun.flash = 0;
            this.stepCoasts(dt);
            // Rivals still reach the line while the player reads the result overlay.
            for (const driver of this.opponents) if (driver.racer.car.active) {
                driver.racer.car.step(dt, this.driveOpponent(driver, dt), true);
                if (driver.racer.car.commitFinish()) this.assignStopLane(driver.racer);
            }
            return;
        }
        if (this.phase === 'wrecked') {
            // Only the destroyed player has stopped. The remaining race keeps simulating.
            this.stepCars(dt, input);
            if (!this.practice) this.supplies.update(dt, this.racers);
            this.wreckRemaining -= dt;
            if (this.wreckRemaining <= 0) this.phase = 'finished';
            return;
        }
        if (this.phase === 'countdown') {
            this.countdown = Math.max(0, this.countdown - dt);
            if (this.countdown < .00001) {
                this.countdown = 0;
                this.phase = 'racing';
            }
            return;
        }
        if (this.phase !== 'racing') return;

        const previousDistance = this.player.trackDistance, previousLap = this.player.completedLaps;
        this.stepCars(dt, input);
        if (!this.practice && this.laps > 1 && this.finalLapAt === null && previousLap < this.laps - 1
            && this.player.completedLaps === this.laps - 1 && this.player.active) this.finalLapAt = this.player.time;
        this.updateMountainStats(dt, previousDistance);
        this.updateSnowStats(previousDistance);
        this.stats.wallContacts = this.player.wallContacts;
        if (!this.practice && this.player.active) {
            if (this.player.drifting) this.stats.driftSeconds += dt;
            const fork = this.track.fork;
            if (fork && this.player.speed > 4 && this.player.trackDistance > fork.start + 12 && this.player.trackDistance < fork.end - 12) {
                if (this.player.trackLateral < -2) this.stats.innerRoute = true;
                if (this.player.trackLateral > 2) this.stats.outerRoute = true;
            }
        }
        if (!this.practice) {
            const before = this.supplies.playerNitroCollected;
            this.supplies.update(dt, this.racers);
            this.stats.boosts += this.supplies.playerNitroCollected - before;
            this.stats.suppliesCollected = this.supplies.playerCollected;
        }
        if (this.player.destroyed) {
            this.firing = false;
            this.racers[0].gun.flash = 0;
            this.wreckRemaining = wreckDelay;
            this.phase = 'wrecked';
            return;
        }
        if (this.player.finished) {
            this.phase = 'finished';
            this.stopFire();
        }
    }

    get finalLapElapsed(): number | null { return this.finalLapAt === null ? null : Math.max(0, this.player.time - this.finalLapAt); }

    private stopFire(): void {
        this.firing = false;
        this.weapons.bullets.length = this.weapons.impacts.length = 0;
        for (const { gun } of this.racers) { gun.flash = 0; gun.aimRemaining = 0; }
    }

    get coasting(): boolean {
        return this.racers.some(({ car }) => car.coasting);
    }

    get standings(): Racer[] {
        return this.racers.slice().sort((a, b) => {
            if (a.car.finished && b.car.finished) return a.car.time - b.car.time || a.id - b.id;
            if (a.car.finished !== b.car.finished) return a.car.finished ? -1 : 1;
            if (a.car.destroyed !== b.car.destroyed) return a.car.destroyed ? 1 : -1;
            return b.car.raceProgress - a.car.raceProgress || a.id - b.id;
        });
    }

    private stepCars(dt: number, playerInput: DriveInput): void {
        this.stepCoasts(dt);
        for (const driver of this.opponents) {
            if (driver.racer.car.active) driver.racer.car.step(dt, this.driveOpponent(driver, dt), true);
        }
        this.player.step(dt, playerInput, true);

        this.contacts.clear();
        for (let i = 0; i < this.racers.length; i++) {
            const a = this.racers[i].car;
            for (let j = i + 1; a.active && j < this.racers.length; j++) {
                const b = this.racers[j].car;
                const pair = i * this.racers.length + j;
                if (b.active && this.bump(a, b, !this.lastContacts.has(pair))) this.contacts.add(pair);
            }
        }
        [this.lastContacts, this.contacts] = [this.contacts, this.lastContacts];
        // Give the grid time to spread before combat; upgrading never enables a hidden fire-rate jump.
        this.weapons.update(dt, this.racers, this.firing, !this.practice && this.player.time >= 12, false,
            1 + Math.floor(Math.max(0, this.player.time - 12) / 4) % 4);
        for (const racer of this.racers) {
            if (racer.car.commitFinish()) this.assignStopLane(racer);
        }
    }

    private stepCoasts(dt: number): void {
        for (const { car } of this.racers) car.stepCoast(dt);
    }

    private updateMountainStats(dt: number, previous: number): void {
        const road = this.track.mountain, car = this.player;
        if (!road || this.practice || car.destroyed) return;
        road.turns.forEach((zone, i) => {
            if ((this.stats.mountainDriftMask & (1 << i)) !== 0) return;
            this.mountainDriftTimers[i] = car.drifting && car.trackDistance >= zone.start && car.trackDistance <= zone.end
                ? this.mountainDriftTimers[i] + dt : 0;
            if (this.mountainDriftTimers[i] >= .3 - 1e-7) this.stats.mountainDriftMask |= 1 << i;
        });
        const d = car.trackDistance;
        if (d < road.start - 2) this.mountainEntry = null;
        if (previous < road.start && d >= road.start && d < road.start + 3) {
            this.mountainEntry = { lap: car.completedLaps, route: car.trackRoute, walls: car.wallContacts, dirty: false, epoch: car.mudEpoch };
        }
        const entry = this.mountainEntry;
        if (!entry) return;
        if (entry.epoch !== car.mudEpoch) { this.mountainEntry = null; return; }
        if (d > road.start + 5 && d < road.end - 3) entry.route = car.trackRoute;
        if (entry.route === 'main' && d >= road.bridgeStart && previous <= road.bridgeEnd && entry.walls !== car.wallContacts) entry.dirty = true;
        entry.walls = car.wallContacts;
        if (previous < road.end + 2 && d >= road.end + 2 && d < road.end + 5) {
            if (!this.mountainPasses.has(entry.lap)) {
                this.mountainPasses.add(entry.lap);
                this.stats.mountainRouteMask |= entry.route === 'outer' ? 2 : 1;
                if (entry.route === 'main' && !entry.dirty) this.stats.mountainBridgePasses++;
            }
            this.mountainEntry = null;
        }
    }

    private updateSnowStats(previous: number): void {
        const bridge = this.track.snowBridge, car = this.player;
        if (!bridge || this.practice || car.destroyed) return;
        const d = car.trackDistance;
        if (d < bridge.start - 3) this.snowEntry = null;
        if (previous < bridge.start && d >= bridge.start && d < bridge.start + 4) {
            this.snowEntry = { lap: car.completedLaps, walls: car.wallContacts, epoch: car.mudEpoch };
        }
        const entry = this.snowEntry;
        if (entry && previous < bridge.end && d >= bridge.end && d < bridge.end + 4) {
            if (entry.walls === car.wallContacts && entry.epoch === car.mudEpoch && !this.snowPasses.has(entry.lap)) {
                this.snowPasses.add(entry.lap); this.stats.snowBridgePasses++;
            }
            this.snowEntry = null;
        }
    }

    private assignStopLane({ car }: Racer): void {
        let closest = Infinity;
        for (const lane of this.track.mountain || (this.track.id==='town'||this.track.id==='oasis'||this.track.id==='snow'||this.track.id==='twilight') ? [-4, -2, 0, 2, 4] : stopLanes) {
            if (this.racers.some(other => other.car !== car && other.car.finished && other.car.stopLane === lane)) continue;
            const offset = Math.abs(car.trackLateral - lane);
            if (offset >= closest) continue;
            closest = offset;
            car.stopLane = lane;
        }
    }

    private driveOpponent(driver: Opponent, dt: number): DriveInput {
        const { id, car } = driver.racer;
        const setup = entries[id];
        if (car.time < setup.delay) return { steer: 0, throttle: false, brake: false };

        driver.stalled = car.speed < 1.6 && !driver.waiting ? driver.stalled + dt : 0;
        if (driver.stalled > 2.3) {
            car.recover();
            driver.stalled = 0;
            driver.thinkIn = 0;
        }

        driver.thinkIn -= dt;
        if (driver.thinkIn <= 0) {
            driver.lane = this.chooseLane(driver);
            driver.thinkIn = driver.racer.elite ? .11 + id * .01 : .16 + id * .019;
        }

        const mountain = this.track.mountain;
        if (mountain && car.trackDistance >= mountain.start - 18 && car.trackDistance < mountain.start && driver.routeLap !== car.completedLaps) {
            driver.routeLap = car.completedLaps;
            const busy = this.racers.some(r => r.car.active && r.car.trackRoute === 'main'
                && r.car.trackDistance > mountain.bridgeStart - 3 && r.car.trackDistance < mountain.bridgeEnd + 2);
            driver.route = (id + car.completedLaps) % 2 === 0 || busy ? 'outer' : 'main';
            driver.thinkIn = 0;
        }
        const route = mountain ? driver.route : 'main';
        if (mountain) driver.lane = car.trackDistance > mountain.start - 14 && car.trackDistance < mountain.end + 3
            ? route === 'main' ? 0 : (id % 2 ? 1 : -1) * 1.4 : this.chooseLane(driver);
        const bridge=this.track.snowBridge??this.track.cityPass;
        const atBridge=!!bridge&&car.trackDistance>bridge.start-24&&car.trackDistance<bridge.end+12;
        if(atBridge)driver.lane=(id%2?1:-1)*1.35;
        const road = this.track.at(car.trackDistance, route);
        const ahead = this.track.at(car.trackDistance + 5 + car.speed * .28, route);
        const curveDistance = 8 + car.speed * .54;
        const curve = this.track.at(car.trackDistance + curveDistance, route);
        const bend = Math.acos(clamp(road.tx * curve.tx + road.tz * curve.tz, -1, 1));
        // Linked town corners can cancel their end headings. Inspect the intervening
        // bends as well so opponents brake before the first street corner.
        let townCurvature=0;
        if(this.track.id==='town'||this.track.id==='oasis'||this.track.id==='snow'||this.track.id==='twilight'){
            let previous=road;
            for(let ahead=3;ahead<=Math.max(18,curveDistance);ahead+=3){
                const next=this.track.at(car.trackDistance+ahead);
                townCurvature=Math.max(townCurvature,Math.acos(clamp(previous.tx*next.tx+previous.tz*next.tz,-1,1))/3);previous=next;
            }
        }
        const targetX = ahead.x - ahead.tz * driver.lane;
        const targetZ = ahead.z + ahead.tx * driver.lane;
        const heading = Math.atan2(targetX - car.x, car.z - targetZ);
        const quarry = this.track.id !== 'harbor';
        const safeBoost = !atBridge && bend < .16 && townCurvature < .012 && car.speed > 9 && Math.abs(car.trackLateral - driver.lane) < 1.6
            && (!mountain || car.trackDistance < mountain.start - 20 || car.trackDistance > mountain.end + 15);
        if (safeBoost) car.activateNitro();
        const maximum = car.boost > 0 ? car.vehicle.boostSpeed + car.boostModifier : car.vehicle.topSpeed + car.speedModifier;
        let pace = maximum * (driver.racer.elite ? .995 : quarry ? .99 : .97)
            - (driver.racer.elite ? 3.3 : quarry ? 3.5 : 4.1) * clamp(bend / 1.35, 0, 1);
        // Faster grades need to see the braking zone before entering a tight bend.
        const farDistance = curveDistance + Math.max(0, car.speed - 24) * 1.8;
        const far = this.track.at(car.trackDistance + farDistance, route);
        const farBend = Math.acos(clamp(road.tx * far.tx + road.tz * far.tz, -1, 1));
        const curvature = Math.max(bend / curveDistance, farBend / farDistance);
        const cornerLimit = Math.sqrt((12 + car.vehicle.grip * 4) / Math.max(.001, curvature));
        pace = Math.min(pace, cornerLimit);

        driver.waiting = false;
        if (this.track.id === 'windmill' || this.track.id === 'town' || this.track.id === 'oasis' || this.track.id === 'snow' || this.track.id === 'twilight') pace = Math.min(pace, (car.boost > 0 ? 28 : 24) - 11 * clamp(bend / 1.05, 0, 1));
        if(this.track.id==='town'||this.track.id==='oasis'||this.track.id==='snow'||this.track.id==='twilight'){
            const insideCurvature=townCurvature/Math.max(.6,1-Math.abs(driver.lane)*townCurvature);
            pace=Math.min(pace,Math.sqrt((10+car.vehicle.grip*3.5)/Math.max(.001,insideCurvature)));
            pace=Math.min(pace,Math.max(7.5,24-17*Math.abs(angleBetween(car.heading,heading))));
        }
        if(atBridge)pace=Math.min(pace,Math.abs(car.trackLateral-driver.lane)>1.0?14.5:19);
        if (mountain) {
            pace = Math.min(pace, (car.boost > 0 ? 28 : 24) - 11 * clamp(bend / 1.05, 0, 1));
            if (route === 'outer' && car.trackDistance > mountain.start - 6 && car.trackDistance < mountain.end + 4) {
                pace = Math.min(pace, Math.max(8.5, 20 - 14 * Math.abs(angleBetween(car.heading, heading))));
            }
            if (route === 'main' && car.trackDistance > mountain.bridgeStart - 10 && car.trackDistance < mountain.bridgeEnd + 3) {
                // The bridge is straight: centre first, then maintain speed while respecting its queue.
                pace = Math.min(pace, Math.abs(car.trackLateral) > .55 ? 8.4 : driver.racer.elite ? 12.2 : 11.4);
                const candidates = this.racers.filter(r => r.car.active && r.car.trackRoute === 'main'
                    && r.car.trackDistance > mountain.bridgeStart - 12 && r.car.trackDistance < mountain.bridgeEnd + 2
                    && (r.id === 0 || this.opponents.find(o => o.racer.id === r.id)!.route === 'main'));
                candidates.sort((a, b) => b.car.trackDistance - a.car.trackDistance || a.id - b.id);
                if (candidates[0]?.id !== id && car.trackDistance < mountain.bridgeStart - 1) {
                    pace = Math.min(pace, Math.max(0, (mountain.bridgeStart - 2.5 - car.trackDistance) * 1.7));
                    driver.waiting = true;
                }
            }
        }

        pace *= this.opponentPace + (driver.racer.elite ? .035 : .004 * (id % 3));
        for (const { car: other } of this.racers) {
            if (other === car || !other.active || mountain && other.trackRoute !== car.trackRoute) continue;
            const gap = this.alongGap(car, other);
            if (gap > 0 && gap < 11 && Math.abs(other.trackLateral - driver.lane) < 2.35) {
                pace = Math.min(pace, Math.max(mountain ? 0 : 4.5, other.speed + (gap - 5) * .7));
            }
        }

        return {
            steer: clamp(angleBetween(car.heading, heading) / (driver.racer.elite ? .46 : .50), -1, 1),
            throttle: car.speed < pace - .05,
            brake: car.speed > pace + .8,
        };
    }

    private chooseLane(driver: Opponent): number {
        const { id, car } = driver.racer;
        const length = this.track.length;
        const fork = this.track.fork;
        if (fork && car.trackDistance >= fork.start - 24 && car.trackDistance <= fork.end) {
            const committed = car.trackDistance >= fork.start && Math.abs(car.trackLateral) > 1.05;
            return (committed ? Math.sign(car.trackLateral) : id % 2 ? 1 : -1) * 4.65;
        }
        let bestLane = driver.lane;
        let bestCost = Infinity;
        for (const lane of this.track.mountain || (this.track.id==='town'||this.track.id==='oasis'||this.track.id==='snow'||this.track.id==='twilight') ? [-2.6, 0, 2.6] : lanes) {
            let cost = Math.abs(lane - car.trackLateral) * .16 + Math.abs(lane - driver.lane) * .14;
            cost += Math.abs(lane - entries[id].lane) * .075;
            for (const item of this.supplies.items) {
                const gap = (item.distance - car.trackDistance + length) % length;
                if (gap < 25 && Math.abs(lane - item.lateral) < 1.4 && (!item.route || item.route === car.trackRoute)) {
                    const needed = item.kind === 'nitro' || item.kind === 'ammo' && driver.racer.gun.ammo < driver.racer.gun.capacity * .7
                        || item.kind === 'medical' && car.health < car.maxHealth * .8;
                    if (needed) cost -= 1.3 * (1 - gap / 30);
                }
            }
            for (const hazard of this.track.hazards) {
                const ahead = (hazard.start - car.trackDistance + length) % length;
                const inside = car.trackDistance >= hazard.start && car.trackDistance <= hazard.end;
                if ((inside || ahead < 24) && lane >= hazard.inside - .8 && lane <= hazard.outside + .8) {
                    cost += inside ? 12 : 5 + (24 - ahead) * .24;
                }
            }
            for (const { car: other } of this.racers) {
                if (other === car || !other.active || Math.abs(lane - other.trackLateral) >= 2.5) continue;
                const gap = this.alongGap(car, other);
                if (gap > -5 && gap < 18) {
                    cost += gap < 5 ? 4.8 : 2.6 * (1 - gap / 20) + Math.max(0, car.speed - other.speed) * .16;
                }
            }
            if (cost < bestCost) {
                bestCost = cost;
                bestLane = lane;
            }
        }
        return bestLane;
    }

    private alongGap(a: DrivingSimulation, b: DrivingSimulation): number {
        const length = this.track.length;
        return (b.trackDistance - a.trackDistance + length * 1.5) % length - length / 2;
    }

    private bump(a: DrivingSimulation, b: DrivingSimulation, newContact: boolean): boolean {
        if (Math.hypot(b.x - a.x, b.z - a.z) >= 4) return false;
        const ax = Math.sin(a.heading);
        const az = -Math.cos(a.heading);
        const bx = Math.sin(b.heading);
        const bz = -Math.cos(b.heading);
        let nearX = 0;
        let nearZ = 0;
        let nearest = 1.98 ** 2;
        for (const aOffset of bumperOffsets) {
            for (const bOffset of bumperOffsets) {
                const dx = b.x + bx * bOffset - a.x - ax * aOffset;
                const dz = b.z + bz * bOffset - a.z - az * aOffset;
                const squared = dx * dx + dz * dz;
                if (squared < nearest) {
                    nearest = squared;
                    nearX = dx;
                    nearZ = dz;
                }
            }
        }
        if (nearest >= 1.98 ** 2) return false;

        const distance = Math.sqrt(nearest);
        const nx = distance > .0001 ? nearX / distance : -az;
        const nz = distance > .0001 ? nearZ / distance : ax;
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        const impulse = Math.max(0, closing * .53 + (1.98 - distance) * .75);
        a.vx -= nx * impulse;
        a.vz -= nz * impulse;
        b.vx += nx * impulse;
        b.vz += nz * impulse;
        a.speed = Math.hypot(a.vx, a.vz);
        b.speed = Math.hypot(b.vx, b.vz);
        if (newContact && closing > 6) {
            a.damage('collision');
            b.damage('collision');
        }
        return true;
    }
}

