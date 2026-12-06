import { DrivingSimulation } from './DrivingSimulation';
import { WeaponFamily, weaponBarrels, weaponMuzzle, weaponPart } from './PartsCatalog';
import { weaponRoofOffset } from './WeaponMounts';

export interface GunState {
    level: number; family: WeaponFamily; cooldown: number; heat: number; overheated: boolean; flash: number; sequence: number;
    ammo: number; capacity: number; triggerDown: boolean; aimAngle: number; targetId: number | null;
    aimRemaining: number;
}
export interface ArmedRacer { id: number; car: DrivingSimulation; gun: GunState; }
export interface Bullet {
    x: number; z: number; height: number; vx: number; vz: number; life: number;
    source: number; damage: number;
    kind: WeaponFamily; age: number; duration: number; originHeight: number; blast: number;
}
export interface BulletImpact { x: number; z: number; height: number; age: number; sequence: number; }
export const bulletSpeed = 60;
export const bulletRange = 14;
export const gunCooling = .24;
export const sniperAimDuration = .45;
export const sniperBoltSoundDelay = .22;

export function newGun(level = 1, family: WeaponFamily = 'rifle'): GunState {
    const capacity = weaponPart(family, level).capacity;
    return { level, family, cooldown: 0, heat: 0, overheated: false, flash: 0, sequence: 0, ammo: capacity, capacity,
        triggerDown: false, aimAngle: 0, targetId: null, aimRemaining: 0 };
}

export interface SniperTrace { x: number; z: number; height: number; tx: number; tz: number; targetHeight: number; age: number; }
export interface FlameSpray { x: number; z: number; height: number; angle: number; length: number; spread: number; age: number; sequence: number; }
interface Burn { target: DrivingSimulation; source: number; remaining: number; tick: number; }

export interface GrenadeBlast { x: number; z: number; age: number; radius: number; sequence: number; }

function circleHit(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number | null {
    const dx = bx - ax, dz = bz - az, ox = ax - cx, oz = az - cz;
    const length = dx * dx + dz * dz;
    const c = ox * ox + oz * oz - .88 * .88;
    if (c <= 0) return 0;
    const b = ox * dx + oz * dz, discriminant = b * b - length * c;
    if (length < .000001 || discriminant < 0) return null;
    const t = (-b - Math.sqrt(discriminant)) / length;
    return t >= 0 && t <= 1 ? t : null;
}

export class GunBattle {
    playerHits = 0;
    readonly bullets: Bullet[] = [];
    readonly impacts: BulletImpact[] = [];
    readonly explosions: GrenadeBlast[] = [];
    readonly traces: SniperTrace[] = [];
    readonly flames: FlameSpray[] = [];
    readonly burns: Burn[] = [];
    private racers: readonly ArmedRacer[] = [];
    private impactSequence = 0;

    reset(racers: readonly ArmedRacer[]): void {
        this.playerHits = 0;
        this.bullets.length = this.impacts.length = 0;
        this.explosions.length = 0;
        this.traces.length = this.flames.length = this.burns.length = 0;
        this.racers = racers;
        this.impactSequence = 0;
        for (const { gun } of racers) Object.assign(gun, newGun(gun.level, gun.family));
    }

    fire({ id, car, gun }: ArmedRacer, racers: readonly ArmedRacer[] = this.racers): boolean {
        if (!car.active || gun.level === 0 || gun.ammo <= 0 || gun.cooldown > .00001 || gun.aimRemaining > 0 || gun.overheated || this.bullets.length > 144) return false;
        const part = weaponPart(gun.family, gun.level), sin = Math.sin(car.heading), cos = Math.cos(car.heading);
        if (part.mode === 'sniper') {
            const target = this.nearest({ id, car, gun }, racers);
            if (!target) { gun.targetId = null; return false; }
            gun.aimAngle = Math.atan2(target.car.x - car.x, car.z - target.car.z); gun.targetId = target.id;
            gun.aimRemaining = sniperAimDuration;
            return true;
        } else if (part.mode === 'flame') {
            const muzzle = weaponMuzzle(gun.family), x = car.x + sin * muzzle.forward, z = car.z - cos * muzzle.forward;
            this.flames.push({ x, z, height: muzzle.height + weaponRoofOffset(car.vehicle.id) + .11,
                angle: car.heading, length: part.range, spread: part.spread, age: 0, sequence: gun.sequence });
            for (const target of racers) {
                if (target.id === id || !target.car.active) continue;
                const dx = target.car.x - x, dz = target.car.z - z, forward = dx * sin - dz * cos, side = dx * cos + dz * sin;
                // Distance is measured from the nozzle, matching the rendered cone; .7 m includes the car's body.
                if (forward < -.35 || forward > part.range || Math.abs(side) > .25 + Math.max(0, forward) * Math.tan(part.spread) + .7) continue;
                if (target.car.damage('flame', part.damage)) { if (id === 0) this.playerHits++; }
                const burn = this.burns.find(b => b.target === target.car);
                if (burn) { burn.remaining = 1; burn.source = id; }
                else this.burns.push({ target: target.car, source: id, remaining: 1, tick: .25 });
            }
        } else {
            const barrels = weaponBarrels(gun.family, gun.level), count = part.pellets;
            for (let index = 0; index < count; index++) {
                const barrel = index % barrels.length, side = barrels[barrel], muzzle = weaponMuzzle(gun.family, barrel);
                const angle = car.heading + (gun.family === 'shotgun' ? (index / (count - 1) * 2 - 1) * part.spread : 0);
                const height = muzzle.height + weaponRoofOffset(car.vehicle.id) + .11, duration = part.range / part.speed;
                this.bullets.push({ x: car.x + sin * muzzle.forward + cos * side,
                    z: car.z - cos * muzzle.forward + sin * side, height,
                    vx: Math.sin(angle) * part.speed + (gun.family === 'grenade' ? car.vx : 0),
                    vz: -Math.cos(angle) * part.speed + (gun.family === 'grenade' ? car.vz : 0), life: duration,
                    source: id, damage: part.damage, kind: gun.family, age: 0, duration, originHeight: height, blast: part.blast });
            }
        }
        this.commitShot(gun);
        return true;
    }

    private commitShot(gun: GunState): void {
        const part = weaponPart(gun.family, gun.level);
        gun.cooldown = part.interval;
        gun.ammo--;
        gun.flash = part.mode === 'flame' ? .13 : .075;
        gun.sequence++;
        gun.heat = Math.min(1, gun.heat + part.heat);
        if (gun.heat >= .999) gun.overheated = true;
    }

    private shootSniper({ id, car, gun }: ArmedRacer, target: ArmedRacer): void {
        const muzzle = weaponMuzzle(gun.family), height = muzzle.height + weaponRoofOffset(car.vehicle.id) + .11;
        const tx = target.car.x, tz = target.car.z, targetHeight = 1.3 + weaponRoofOffset(target.car.vehicle.id);
        this.traces.push({ x: car.x + Math.sin(gun.aimAngle) * muzzle.forward, z: car.z - Math.cos(gun.aimAngle) * muzzle.forward,
            height, tx, tz, targetHeight, age: 0 });
        if (target.car.damage('bullet', weaponPart(gun.family, gun.level).damage)) {
            if (id === 0) this.playerHits++;
            this.impacts.push({ x: tx, z: tz, height: targetHeight, age: 0, sequence: this.impactSequence++ });
        }
        this.commitShot(gun);
    }

    update(dt: number, racers: readonly ArmedRacer[], playerFiring: boolean, allowAI = true, harderAI = false, aiShooterId?: number): void {
        this.racers = racers;
        this.decay(dt);
        for (const racer of racers) {
            const { car, gun, id } = racer;
            gun.cooldown = Math.max(0, gun.cooldown - dt);
            gun.flash = Math.max(0, gun.flash - dt);
            gun.heat = Math.max(0, gun.heat - gunCooling * dt);
            if (gun.overheated && gun.heat <= .30) gun.overheated = false;
            const part = weaponPart(gun.family, gun.level);
            if (gun.aimRemaining > 0) {
                const target = car.active && gun.level > 0 && gun.ammo > 0 && gun.family === 'sniper' ? this.nearest(racer, racers) : null;
                if (!target) { gun.aimRemaining = 0; gun.targetId = null; }
                else {
                    gun.aimAngle = Math.atan2(target.car.x - car.x, car.z - target.car.z); gun.targetId = target.id;
                    gun.aimRemaining = Math.max(0, gun.aimRemaining - dt);
                    if (gun.aimRemaining <= .00001) { gun.aimRemaining = 0; this.shootSniper(racer, target); }
                }
            }
            if (gun.family === 'sniper' && gun.flash <= 0) {
                const target = this.nearest(racer, racers); gun.targetId = target?.id ?? null;
                gun.aimAngle = target ? Math.atan2(target.car.x - car.x, car.z - target.car.z) : car.heading;
            } else if (gun.family !== 'sniper') { gun.aimAngle = car.heading; gun.targetId = null; }
            const requested = car.active && (id === 0 ? playerFiring : allowAI && (aiShooterId === undefined || aiShooterId === id)
                && car.time > (harderAI ? 4 + id * .45 : 7 + id * .8)
                && (car.time + id * .71) % (harderAI ? 2.8 : 4) < (harderAI ? .85 : .40) && this.hasTarget(racer, racers)
                && (part.automatic || gun.cooldown <= .00001 && !gun.triggerDown));
            if (requested && (part.automatic || !gun.triggerDown)) this.fire(racer, racers);
            gun.triggerDown = requested;
        }
        let alive = 0;
        for (const bullet of this.bullets) {
            const travel = Math.min(dt, bullet.life);
            const bx = bullet.x + bullet.vx * travel, bz = bullet.z + bullet.vz * travel;
            let nearest = 2, target: DrivingSimulation | null = null;
            for (const { id, car } of racers) {
                if (id === bullet.source || !car.active) continue;
                for (const offset of [-.87, .87]) {
                    const hit = circleHit(bullet.x, bullet.z, bx, bz,
                        car.x + Math.sin(car.heading) * offset, car.z - Math.cos(car.heading) * offset);
                    if (hit !== null && hit < nearest) { nearest = hit; target = car; }
                }
            }
            if (target) {
                const x = bullet.x + (bx - bullet.x) * nearest, z = bullet.z + (bz - bullet.z) * nearest;
                if (bullet.kind === 'grenade' || bullet.kind === 'rocket') this.detonate(bullet, x, z, racers, target);
                else if (target.damage('bullet', bullet.damage)) {
                    if (bullet.source === 0) this.playerHits++;
                    this.impacts.push({ x, z, height: bullet.height, age: 0, sequence: this.impactSequence++ });
                    if (this.impacts.length > 96) this.impacts.shift();
                }
                continue;
            }
            bullet.life -= dt; bullet.age += travel;
            bullet.x = bx; bullet.z = bz;
            if (bullet.kind === 'grenade') {
                const t = Math.min(1, bullet.age / bullet.duration);
                bullet.height = bullet.originHeight * (1 - t) + 5.6 * t * (1 - t) + .12 * t;
            }
            if (bullet.life <= .00001) {
                if (bullet.kind === 'grenade' || bullet.kind === 'rocket') this.detonate(bullet, bx, bz, racers);
                continue;
            }
            this.bullets[alive++] = bullet;
        }
        this.bullets.length = alive;
        for (let i = this.burns.length - 1; i >= 0; i--) {
            const burn = this.burns[i]; burn.tick -= dt;
            if (!burn.target.active || burn.remaining <= 0) { this.burns.splice(i, 1); continue; }
            if (burn.tick <= 0) { burn.tick += .25; burn.target.damage('flame', 1); }
        }
    }

    decay(dt: number): void {
        let alive = 0;
        for (const impact of this.impacts) {
            impact.age += dt;
            if (impact.age < .18) this.impacts[alive++] = impact;
        }
        this.impacts.length = alive;
        alive = 0;
        for (const blast of this.explosions) {
            blast.age += dt;
            if (blast.age < .58) this.explosions[alive++] = blast;
        }
        this.explosions.length = alive;
        for (const list of [this.traces, this.flames]) for (let i = list.length - 1; i >= 0; i--) {
            list[i].age += dt; if (list[i].age >= .24) list.splice(i, 1);
        }
        for (let i = this.burns.length - 1; i >= 0; i--) {
            this.burns[i].remaining -= dt;
            if (this.burns[i].remaining <= 0 || !this.burns[i].target.active) this.burns.splice(i, 1);
        }
    }

    private detonate(bullet: Bullet, x: number, z: number, racers: readonly ArmedRacer[], direct?: DrivingSimulation): void {
        this.explosions.push({ x, z, age: 0, radius: bullet.blast, sequence: this.impactSequence++ });
        if (this.explosions.length > 12) this.explosions.shift();
        for (const { id, car } of racers) {
            if (id === bullet.source || !car.active) continue;
            const distance = Math.max(0, Math.hypot(car.x - x, car.z - z) - .8);
            if (car !== direct && distance >= bullet.blast) continue;
            const power = car === direct ? 1 : 1 - .65 * distance / bullet.blast;
            if (car.damage('grenade', Math.max(1, Math.round(bullet.damage * power))) && bullet.source === 0) this.playerHits++;
        }
    }

    private hasTarget(source: ArmedRacer, racers: readonly ArmedRacer[]): boolean {
        if (source.gun.family === 'sniper') return !!this.nearest(source, racers);
        const sin = Math.sin(source.car.heading), cos = Math.cos(source.car.heading);
        return racers.some(({ id, car }) => {
            if (id === source.id || !car.active) return false;
            const dx = car.x - source.car.x, dz = car.z - source.car.z;
            const forward = dx * sin - dz * cos, side = dx * cos + dz * sin;
            return forward > 1 && forward < weaponPart(source.gun.family, source.gun.level).range - .5
                && Math.abs(side) < (source.gun.family === 'flame' ? 1 + forward * Math.tan(.32) : source.gun.family === 'shotgun' ? 1.85 : 1.45);
        });
    }

    private nearest(source: ArmedRacer, racers: readonly ArmedRacer[]): ArmedRacer | null {
        let result: ArmedRacer | null = null, distance = weaponPart(source.gun.family, source.gun.level).range;
        for (const racer of racers) {
            if (racer.id === source.id || !racer.car.active) continue;
            const d = Math.hypot(racer.car.x - source.car.x, racer.car.z - source.car.z);
            if (d <= distance && (!result || d < distance || racer.id < result.id)) { distance = d; result = racer; }
        }
        return result;
    }
}
