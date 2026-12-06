import { clamp, HarborTrack } from './HarborTrack';
import { Vehicle, vehicles, starterVehicle } from './VehicleCatalog';
import { isMuddy, mudCarryDistance } from './ObstacleSurface';
import { RoadRoute } from './MountainRoad';

export interface DriveInput {
    steer: number;
    direction?: { heading: number; strength: number };
    throttle: boolean;
    brake: boolean;
}

export const maxHealth = 100;
export type DamageCause = 'wall' | 'collision' | 'spikes' | 'bullet' | 'grenade' | 'flame';
const damageAmounts: Record<DamageCause, number> = { wall: 10, collision: 15, spikes: 20, bullet: 5, grenade: 24, flame: 2 };

const nitroFadeTime = .30;
const finishDeceleration = 6.8;

export class DrivingSimulation {
    x = 0;
    z = 0;
    heading = 0;
    vx = 0;
    vz = 0;
    speed = 0;
    time = 0;
    energy = 0;
    boost = 0;
    puncture = 0;
    drifting = false;
    reversing = false;
    onMud = false;
    readonly rearMud = [0, 0];
    readonly rearWet = [false, false];
    mudEpoch = 0;
    finished = false;
    health = maxHealth;
    maxHealth = maxHealth;
    lastHit: { cause: DamageCause; amount: number } | null = null;
    hitTime = 0;
    onImpact?: () => void;
    completedLaps = 0;
    nextGate = 1;
    wrongWayTime = 0;
    wallFlash = 0;
    trackDistance = 0;
    trackLateral = 0;
    trackRoute: RoadRoute = 'main';
    wallContacts = 0;
    stopLane = 0;
    lateralGrip = 1;
    speedModifier = 0;
    boostModifier = 0;
    acceleration = 8.8;
    nitroDuration = 2.2;
    mudRetention = .72;
    vehicle: Vehicle = vehicles[starterVehicle];

    private safeDistance = 3;
    private safeLateral = 0;
    private safeRoute: RoadRoute = 'main';
    private inSpikes = false;
    private wallContact = false;
    private collisionProtection = 0;
    private attackProtection = 0;
    private finishTime: number | null = null;
    private finishLane = 0;
    private coastTravel = 0;
    private reverseWait = 0;

    constructor(readonly track: HarborTrack, readonly laps = 1, private readonly takesDamage = true) {
        this.restart();
    }

    restart(distance = 3, lateral = 0): void {
        this.time = 0;
        this.energy = 0;
        this.finished = false;
        this.health = this.maxHealth;
        this.lastHit = null;
        this.hitTime = this.attackProtection = 0;
        this.finishTime = null;
        this.finishLane = this.stopLane = lateral;
        this.coastTravel = 0;
        this.completedLaps = 0;
        this.nextGate = 1;
        this.trackRoute = this.safeRoute = 'main'; this.wallContacts = 0;
        this.safeDistance = distance;
        this.safeLateral = lateral;
        this.recover(lateral);
        this.collisionProtection = 0;
    }

    recover(lateral = this.track.medianWidth(this.safeDistance) > 0 ? this.safeLateral : 0): void {
        if (!this.active) return;
        const point = this.track.at(this.safeDistance, this.safeRoute);
        this.x = point.x - point.tz * lateral;
        this.z = point.z + point.tx * lateral;
        this.heading = Math.atan2(point.tx, -point.tz);
        this.trackDistance = point.distance;
        this.trackLateral = lateral;
        this.trackRoute = this.safeRoute;
        this.vx = this.vz = this.speed = 0;
        this.boost = this.puncture = this.wrongWayTime = this.wallFlash = 0;
        this.drifting = this.inSpikes = this.onMud = false;
        this.reversing = false; this.reverseWait = 0;
        this.rearMud.fill(0);
        this.rearWet.fill(false);
        this.mudEpoch++;
        this.wallContact = false;
        this.collisionProtection = 1;
    }

    get destroyed(): boolean { return this.health === 0; }
    get active(): boolean { return !this.finished && !this.destroyed; }
    get coasting(): boolean { return this.finished && this.speed > 0; }
    heal(amount: number): number {
        if (!this.active || !Number.isFinite(amount) || amount <= 0) return 0;
        const before = this.health; this.health = Math.min(this.maxHealth, this.health + Math.round(amount)); return this.health - before;
    }

    damage(cause: DamageCause, bulletDamage = damageAmounts[cause]): boolean {
        if (!this.active || !this.takesDamage) return false;
        const attack = cause === 'spikes';
        const weapon = cause === 'bullet' || cause === 'grenade' || cause === 'flame';
        if (weapon && (!Number.isFinite(bulletDamage) || bulletDamage <= 0)) return false;
        if (!weapon && (attack ? this.attackProtection > 0 : this.collisionProtection > 0)) return false;
        if (attack) this.attackProtection = 2;
        const amount = Math.min(this.health, weapon ? bulletDamage : damageAmounts[cause]);
        this.health = Math.max(0, Math.round((this.health - amount) * 10) / 10);
        this.lastHit = { cause, amount };
        this.hitTime = .95;
        if (this.destroyed) {
            this.reversing = false; this.reverseWait = 0;
            this.finishTime = null;
            this.vx = this.vz = this.speed = this.boost = 0;
            this.drifting = false;
        }
        // Every successful health loss uses the same player feedback, including bullets and spikes.
        this.onImpact?.();
        return true;
    }

    get nitroReady(): boolean {
        return this.energy >= 100 && this.boost === 0 && this.active && !this.reversing;
    }

    get nitroFill(): number {
        return this.boost > 0 ? this.boost / this.nitroDuration : this.energy / 100;
    }

    get nitroPower(): number {
        return Math.min(1, this.boost / nitroFadeTime);
    }

    activateNitro(): boolean {
        if (!this.nitroReady) return false;
        this.energy = 0;
        this.boost = this.nitroDuration;
        return true;
    }

    collectNitro(): boolean {
        if (!this.active || this.reversing) return false;
        this.boost = Math.max(this.boost, 2);
        this.vx += Math.sin(this.heading) * 3;
        this.vz -= Math.cos(this.heading) * 3;
        const speed = Math.hypot(this.vx, this.vz), maximum = this.vehicle.boostSpeed + this.boostModifier;
        const ratio = Math.min(1, maximum / Math.max(.001, speed));
        this.vx *= ratio; this.vz *= ratio; this.speed = Math.hypot(this.vx, this.vz);
        return true;
    }

    step(dt: number, input: DriveInput, deferFinish = false): void {
        if (!this.active) return;
        this.time += dt;
        this.boost = Math.max(0, this.boost - dt);
        this.puncture = Math.max(0, this.puncture - dt);
        this.wallFlash = Math.max(0, this.wallFlash - dt);
        this.hitTime = Math.max(0, this.hitTime - dt);
        this.attackProtection = Math.max(0, this.attackProtection - dt);
        this.collisionProtection = Math.max(0, this.collisionProtection - dt);

        const alongHeading = this.vx * Math.sin(this.heading) - this.vz * Math.cos(this.heading);
        const canBackUp = this.speed < .75 || ((this.wallContact || this.wallFlash > 0) && this.speed < 2.3 && alongHeading < 1);
        if (input.brake && !input.throttle && (this.reversing || canBackUp)) {
            this.reverseWait += dt;
            if (this.reverseWait >= .14) { this.reversing = true; this.boost = 0; }
        } else this.reverseWait = 0;

        const direction = input.direction;
        const headingError = direction ? direction.heading - this.heading : 0;
        const steer = direction
            ? clamp(Math.atan2(Math.sin(headingError), Math.cos(headingError)) / .56, -1, 1) * direction.strength
            : clamp(input.steer, -1, 1);
        const drifting = !this.reversing && input.brake && this.speed >= 7.2 && Math.abs(steer) >= .29;
        this.drifting = drifting;

        const turning = this.reversing ? clamp(Math.max(this.speed, 1.1) / 3.3, 0, 1) * .9
            : clamp(this.speed / 4.1, 0, 1) * (1 - .30 * clamp(this.speed / 20, 0, 1));
        this.heading += steer * (drifting ? 3.02 : 2.36) * this.vehicle.steering * turning * dt;
        const fx = Math.sin(this.heading);
        const fz = -Math.cos(this.heading);
        const rx = -fz;
        const rz = fx;
        let forward = this.vx * fx + this.vz * fz;
        if (!this.reversing) forward = Math.max(0, forward);
        const grip = drifting ? 2.1 : 7.8 * this.vehicle.grip * this.lateralGrip;
        const side = (this.vx * rx + this.vz * rz) * Math.exp(-grip * dt);
        const power = this.nitroPower;
        if (power === 0 && drifting && Math.abs(side) >= 1.3) this.energy = Math.min(100, this.energy + 60 * dt);
        const accel = input.brake ? (drifting ? -3.4 : -12)
            : input.throttle || power > 0 ? this.acceleration + 7.2 * power : -2.0;
        const { topSpeed, boostSpeed } = this.vehicle;
        const normal = topSpeed + this.speedModifier, boosted = boostSpeed + this.boostModifier;
        const maximum = (normal + (boosted - normal) * power)
            * Math.min(this.onMud ? this.mudRetention : 1, this.puncture > 0 ? .78 : 1);
        const reverseMaximum = 4.5 * Math.min(this.onMud ? this.mudRetention : 1, this.puncture > 0 ? .78 : 1);
        if (this.reversing) {
            if (input.brake) forward = clamp(forward - 6.5 * dt, -reverseMaximum, 0);
            else if (input.throttle) {
                forward = clamp(forward + this.acceleration * dt, -reverseMaximum, maximum);
                if (forward >= 0) this.reversing = false;
            } else {
                forward = Math.min(0, forward + 10 * dt);
                if (forward >= 0) this.reversing = false;
            }
        } else forward = clamp(forward + accel * dt, 0, maximum);
        this.vx = fx * forward + rx * side;
        this.vz = fz * forward + rz * side;

        const from = { x: this.x, z: this.z };
        this.x += this.vx * dt;
        this.z += this.vz * dt;
        const position = this.track.project(this.x, this.z, this.trackDistance, this.trackRoute);
        this.trackDistance = position.distance;
        this.trackRoute = position.route ?? 'main';
        const radius = this.track.mountain ? this.vehicle.halfTrack + .04 : .68;
        const boundary = this.track.widthAt(position.distance, this.trackRoute) - radius;
        const median = this.track.medianWidth(position.distance);
        let lateral = clamp(position.lateral, -boundary, boundary);
        if (median > 0 && Math.abs(lateral) < median + .68) {
            lateral = (Math.sign(this.trackLateral) || Math.sign(lateral) || 1) * (median + .68);
        }
        this.trackLateral = lateral;
        if (lateral !== position.lateral) {
            if (!this.wallContact) this.wallContacts++;
            this.x = position.x - position.tz * lateral;
            this.z = position.z + position.tx * lateral;
            const impact = (this.vx * -position.tz + this.vz * position.tx) * Math.sign(position.lateral - lateral);
            if (impact > 0) {
                const retained = (this.vx * position.tx + this.vz * position.tz) * (impact > 3 ? .62 : .96);
                this.vx = retained * position.tx;
                this.vz = retained * position.tz;
                if (impact > 3) {
                    this.wallFlash = .65;
                    if (!this.wallContact) this.damage('wall');
                }
                this.wallContact = true;
            }
        } else if (this.track.laneClearance(position.distance, lateral, this.trackRoute) > 1.03) this.wallContact = false;
        if (this.destroyed) return;
        this.updateMud(Math.hypot(this.x - from.x, this.z - from.z));
        let touchedSpikes = false;
        for (const hazard of this.track.hazards) {
            const inZone = position.distance >= hazard.start && position.distance <= hazard.end
                && lateral >= hazard.inside - .35 && lateral <= hazard.outside + .35;
            if (inZone && hazard.kind === 'spikes') touchedSpikes = true;
        }
        if (touchedSpikes && !this.inSpikes && this.damage('spikes')) {
            this.vx *= .72;
            this.vz *= .72;
            this.puncture = 1.6;
        }
        this.inSpikes = touchedSpikes;
        if (this.destroyed) return;
        this.speed = Math.hypot(this.vx, this.vz);
        const movingAlong = this.vx * position.tx + this.vz * position.tz;
        this.wrongWayTime = !this.reversing && movingAlong < -2.5 ? this.wrongWayTime + dt : 0;
        if (movingAlong > 2 && !this.onMud && !touchedSpikes && this.track.laneClearance(position.distance, lateral, this.trackRoute) > 1.08) {
            this.safeDistance = position.distance;
            this.safeLateral = lateral;
            this.safeRoute = this.trackRoute;
        }

        const gate = this.track.gates[this.nextGate];
        if (this.track.mountain && Math.abs(((position.distance - gate.distance + this.track.length * 1.5) % this.track.length) - this.track.length / 2) > 8) return;
        const crossing = this.track.crossingFraction(gate, from, this);
        if (crossing === null) return;
        if (this.nextGate !== 0) {
            this.nextGate = (this.nextGate + 1) % this.track.gates.length;
            return;
        }

        if (this.completedLaps + 1 === this.laps) {
            this.finishTime = this.time - dt * (1 - crossing);
            if (!deferFinish) this.commitFinish();
        } else {
            this.completedLaps++;
            this.nextGate = 1;
        }
    }

    commitFinish(): boolean {
        if (this.finishTime === null || !this.active) return false;
        this.finished = true;
        this.reversing = false; this.reverseWait = 0;
        this.completedLaps++;
        this.time = this.finishTime;
        this.finishTime = null;
        this.finishLane = this.stopLane = this.trackLateral;
        this.boost = 0;
        this.drifting = false;
        return true;
    }

    stepCoast(dt: number): void {
        if (!this.coasting) return;
        const coastStep = Math.min(dt, this.speed / finishDeceleration);
        const speed = Math.max(0, this.speed - finishDeceleration * dt);
        const advance = (this.speed + speed) * .5 * coastStep;
        this.coastTravel += advance;
        const point = this.track.at(this.trackDistance + advance);
        const progress = Math.min(1, this.coastTravel / 12);
        const lane = this.finishLane + (this.stopLane - this.finishLane) * progress * progress * (3 - 2 * progress);
        this.x = point.x - point.tz * lane;
        this.z = point.z + point.tx * lane;
        this.trackDistance = point.distance;
        this.trackLateral = lane;
        const angle = Math.atan2(point.tx, -point.tz) - this.heading;
        this.heading += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 7);
        this.speed = speed;
        this.vx = point.tx * speed;
        this.vz = point.tz * speed;
        this.updateMud(advance);
    }

    private updateMud(travel: number): void {
        this.onMud = false;
        this.rearWet.fill(false);
        const nearMud = this.track.hazards.some(h => h.kind === 'mud'
            && this.trackDistance >= h.start - 3 && this.trackDistance <= h.end + 3);
        if (nearMud) {
            const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
            for (const axle of [this.vehicle.frontAxle, this.vehicle.rearAxle]) {
                for (let wheel = 0; wheel < 2; wheel++) {
                    const side = (wheel === 0 ? -1 : 1) * this.vehicle.halfTrack;
                    const p = this.track.project(this.x - axle * sin + side * cos,
                        this.z + axle * cos + side * sin, this.trackDistance, this.trackRoute);
                    const wet = isMuddy(this.track.hazards, p.distance, p.lateral);
                    this.onMud = this.onMud || wet;
                    if (axle === this.vehicle.rearAxle) this.rearWet[wheel] = wet;
                }
            }
        }
        for (let wheel = 0; wheel < 2; wheel++) {
            this.rearMud[wheel] = this.rearWet[wheel] ? mudCarryDistance : Math.max(0, this.rearMud[wheel] - travel);
        }
    }

    get lap(): number {
        return Math.min(this.completedLaps + 1, this.laps);
    }

    get raceProgress(): number {
        const length = this.track.length;
        if (this.finished) return this.laps * length;
        const firstSector = this.nextGate === 1;
        let distance = this.trackDistance;
        if (firstSector && distance > length / 2) distance -= length;
        if (this.nextGate === 0 && distance < length / 2) distance += length;
        const previous = firstSector
            ? (this.completedLaps === 0 ? -length / 2 : 0)
            : this.track.gates[(this.nextGate + this.track.gates.length - 1) % this.track.gates.length].distance;
        const next = this.nextGate === 0 ? length : this.track.gates[this.nextGate].distance;
        return this.completedLaps * length + clamp(distance, previous, next);
    }

    get checkedGates(): number {
        return this.nextGate === 0 ? this.track.gates.length - 1 : this.nextGate - 1;
    }

    get upcomingHazard(): 'mud' | 'spikes' | null {
        for (const hazard of this.track.hazards) {
            const remaining = (hazard.start - this.trackDistance + this.track.length) % this.track.length;
            if (remaining < Math.max(11, this.speed * 1.45)) return hazard.kind;
        }
        return null;
    }
}
