import { Node, Vec3 } from 'cc';
import { DrivingSimulation } from './DrivingSimulation';
import { EffectMesh } from './EffectMesh';
import { RaceBursts } from './RaceBursts';
import { Racer } from './RaceSession';
import { SkidSurface } from './SkidSurface';
import { Vehicle } from './VehicleCatalog';
import { HarborTrack } from './HarborTrack';
import { ObstacleEffects } from './ObstacleEffects';
import { GunBattle } from './GunBattle';
import { GunEffects } from './GunEffects';

interface SkidPoint {
    x: number;
    z: number;
    heading: number;
}

interface Puff {
    x: number;
    z: number;
    vx: number;
    vz: number;
    age: number;
    life: number;
    size: number;
    opacity: number;
}

const skidSamplePeriod = 1 / 30;
const puffSides = 9;
const puffRing = Array.from({ length: puffSides }, (_, index) => {
    const angle = index * 2 * Math.PI / puffSides;
    return { x: Math.cos(angle), y: Math.sin(angle) };
});
const jetSections = [
    { at: 0, width: .14, alpha: .95 },
    { at: .12, width: .24, alpha: 1 },
    { at: .34, width: .26, alpha: .93 },
    { at: .56, width: .20, alpha: .78 },
    { at: .79, width: .13, alpha: .52 },
    { at: 1, width: 0, alpha: 0 },
];
const jetAcross = [-1, -.46, 0, .46, 1];
const jetBlue = [.025, .32, 1];
const jetCyan = [.14, .79, 1];
const jetWhite = [.65, .91, 1];

export class HarborEffects {
    private readonly skidSurface: SkidSurface;
    private readonly exhaustMesh: EffectMesh;
    private readonly jetMesh: EffectMesh;
    private readonly bursts: RaceBursts;
    private readonly obstacles: ObstacleEffects;
    private readonly gunEffects: GunEffects;
    private readonly puffLimit: number;
    private readonly puffs: Puff[] = [];
    private readonly nextPuffs: number[];
    private lastSkid: SkidPoint | null = null;
    private skidSampleCooldown = 0;
    private paintClock = 0;
    private puffSequence = 0;
    private jetClock = 0;

    constructor(parent: Node, private readonly racers: readonly Racer[], track: HarborTrack, battle: GunBattle) {
        this.skidSurface = new SkidSurface(parent);
        this.puffLimit = 48 + 20 * (racers.length - 1);
        this.nextPuffs = racers.map(({ id }) => id * .031);
        this.exhaustMesh = new EffectMesh(parent, 'Tailpipe exhaust', this.puffLimit * (puffSides + 1),
            this.puffLimit * puffSides * 3, '#c2cbc2');
        this.jetMesh = new EffectMesh(parent, 'Twin blue nitro jets', racers.length * 2 * jetSections.length * jetAcross.length,
            racers.length * 2 * (jetSections.length - 1) * (jetAcross.length - 1) * 6, '#ffffff', true);
        this.bursts = new RaceBursts(parent, racers.length);
        this.obstacles = new ObstacleEffects(parent, track, racers.map(racer => racer.car));
        this.gunEffects = new GunEffects(parent, racers, battle);
    }

    update(dt: number, throttle: boolean, camera: Node, ambientOnly = false): void {
        dt = Math.min(dt, .1);
        this.obstacles.update(dt, camera);
        this.gunEffects.update(camera);
        if (ambientOnly) { this.clearNitro(); this.bursts.update(this.racers, dt, camera); return; }
        this.skidSampleCooldown -= dt;
        this.paintClock += dt;
        const sim = this.racers[0].car;
        this.recordSkid(sim);
        let alive = 0;
        for (const puff of this.puffs) {
            puff.age += dt;
            if (puff.age >= puff.life) continue;
            puff.x += puff.vx * dt;
            puff.z += puff.vz * dt;
            this.puffs[alive++] = puff;
        }
        this.puffs.length = alive;
        for (const { id, car } of this.racers) {
            if (!car.active) continue;
            this.nextPuffs[id] -= dt;
            if (this.nextPuffs[id] > 0 || car.boost > 0) continue;
            const moving = car.speed > 2;
            if (id === 0) {
                this.emitPuff(car, 1, .66);
                this.nextPuffs[id] = throttle ? .052 : moving ? .095 : .19;
            } else {
                this.emitPuff(car, moving ? .90 : .68, moving ? .60 : .40);
                this.nextPuffs[id] = (moving ? .105 : .29) + id * .007;
            }
        }
        if (this.paintClock >= 1 / 30) {
            this.paintClock = 0;
            this.skidSurface.flush();
            this.drawExhaust(camera.right, camera.up);
        }
        if (this.racers.some(({ car }) => car.active && car.boost > 0)) {
            this.jetClock += dt; this.jetMesh.begin();
            for (const { id, car } of this.racers) if (car.active && car.boost > 0) this.drawNitro(car, this.jetClock + id * .17);
            this.jetMesh.flush();
        } else this.clearNitro();
        this.bursts.update(this.racers, dt, camera);
    }

    get screenShake(): Readonly<{ x: number; y: number }> { return this.bursts.shake.offset; }

    clearScreenShake(): void { this.bursts.shake.reset(); }

    breakSkid(): void {
        this.lastSkid = null;
    }

    breakMudTrails(): void { this.obstacles.breakTrails(); }

    clearNitro(): void {
        if (this.jetClock === 0) return;
        this.jetClock = 0;
        this.jetMesh.begin();
        this.jetMesh.flush();
    }

    reset(): void {
        this.breakSkid();
        this.skidSurface.clear();
        this.puffs.length = 0;
        for (const { id } of this.racers) this.nextPuffs[id] = id * .031;
        this.skidSampleCooldown = this.paintClock = this.puffSequence = 0;
        this.exhaustMesh.begin();
        this.exhaustMesh.flush();
        this.clearNitro();
        this.bursts.reset();
        this.obstacles.reset();
        this.gunEffects.reset();
    }

    destroy(): void {
        this.skidSurface.destroy();
        this.exhaustMesh.destroy();
        this.jetMesh.destroy();
        this.bursts.destroy();
        this.obstacles.destroy();
        this.gunEffects.destroy();
    }

    private recordSkid(sim: DrivingSimulation): void {
        if (!sim.drifting) {
            this.breakSkid();
            return;
        }

        const last = this.lastSkid;
        if (last && this.skidSampleCooldown > 0) return;
        const point = { x: sim.x, z: sim.z, heading: sim.heading };
        const distance = last ? Math.hypot(point.x - last.x, point.z - last.z) : 0;
        if (last && distance < .20) return;
        this.lastSkid = point;
        if (last && distance < 2.5) {
            this.stampSkid(last, point, sim.vehicle);
            this.skidSampleCooldown = skidSamplePeriod;
        }
    }

    private stampSkid(from: SkidPoint, to: SkidPoint, { rearAxle, halfTrack }: Vehicle): void {
        const fromSin = Math.sin(from.heading);
        const fromCos = Math.cos(from.heading);
        const toSin = Math.sin(to.heading);
        const toCos = Math.cos(to.heading);
        for (const side of [-halfTrack, halfTrack]) {
            this.skidSurface.addStroke(
                from.x - rearAxle * fromSin + side * fromCos,
                from.z + rearAxle * fromCos + side * fromSin,
                to.x - rearAxle * toSin + side * toCos,
                to.z + rearAxle * toCos + side * toSin,
            );
        }
    }

    private emitPuff(sim: DrivingSimulation, size: number, opacity: number): void {
        const fx = Math.sin(sim.heading);
        const fz = -Math.cos(sim.heading);
        const { exhaustX, exhaustZ } = sim.vehicle;
        for (const side of [-1, 1]) {
            const sequence = this.puffSequence++;
            const spread = .48 * Math.sin(sequence * 2.16);
            const lateral = side * exhaustX;
            this.puffs.push({
                x: sim.x - exhaustZ * fx - lateral * fz,
                z: sim.z - exhaustZ * fz + lateral * fx,
                vx: .10 * sim.vx - 1.3 * fx - fz * spread,
                vz: .10 * sim.vz - 1.3 * fz + fx * spread,
                age: 0,
                life: .77 + .16 * Math.sin(sequence * 1.46),
                size,
                opacity: opacity * .65,
            });
            if (this.puffs.length > this.puffLimit) this.puffs.shift();
        }
    }

    private drawNitro(sim: DrivingSimulation, time: number): void {
        const power = sim.nitroPower;
        const fx = Math.sin(sim.heading);
        const fz = -Math.cos(sim.heading);
        const { exhaustX, exhaustZ } = sim.vehicle;
        const count = jetAcross.length;
        for (const side of [-1, 1]) {
            const length = (4.75 + .65 * Math.sin(time * 30 + side) + .025 * sim.speed) * (.38 + .62 * power);
            let previous = -1;
            for (const section of jetSections) {
                const back = exhaustZ + section.at * length;
                const wave = Math.sin(time * 37 - section.at * 15 + side) * section.at * .18;
                const center = side * (exhaustX + .20 * section.at) + wave;
                const width = section.width * (.65 + .35 * power) * (1 + .15 * Math.sin(time * 42 - section.at * 9));
                const height = .43 + .19 * section.at;
                const alpha = section.alpha * Math.min(1, power * 1.6);
                const color = section.at < .34 ? jetWhite : jetCyan;
                let row = -1;
                for (const cross of jetAcross) {
                    const lateral = center + cross * width;
                    const vertex = this.jetMesh.vertex(sim.x - back * fx - lateral * fz, height,
                        sim.z - back * fz + lateral * fx, alpha * (1 - Math.abs(cross)), cross === 0 ? color : jetBlue);
                    if (row < 0) row = vertex;
                }
                if (previous >= 0) {
                    for (let i = 0; i < count - 1; i++) {
                        this.jetMesh.triangle(previous + i, row + i, previous + i + 1);
                        this.jetMesh.triangle(row + i, row + i + 1, previous + i + 1);
                    }
                }
                previous = row;
            }
        }
    }

    private drawExhaust(right: Vec3, up: Vec3): void {
        this.exhaustMesh.begin();
        for (const puff of this.puffs) {
            const age = puff.age / puff.life;
            if (age >= 1) continue;
            const radius = (.21 + .60 * age) * puff.size;
            const height = .34 + .57 * age;
            const alpha = puff.opacity * (1 - age);
            const center = this.exhaustMesh.vertex(puff.x, height, puff.z, alpha);
            for (const unit of puffRing) {
                const u = unit.x * radius;
                const v = unit.y * radius;
                this.exhaustMesh.vertex(puff.x + right.x * u + up.x * v,
                    height + right.y * u + up.y * v, puff.z + right.z * u + up.z * v, 0);
            }
            for (let i = 0; i < puffSides; i++) {
                this.exhaustMesh.triangle(center, center + 1 + i, center + 1 + (i + 1) % puffSides);
            }
        }
        this.exhaustMesh.flush();
    }
}
