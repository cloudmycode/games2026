import { Node, Vec3 } from 'cc';
import { EffectMesh } from './EffectMesh';
import { GunBattle } from './GunBattle';
import { weaponBarrels, weaponMuzzle } from './PartsCatalog';
import { Racer } from './RaceSession';
import { weaponRoofOffset } from './WeaponMounts';

const gold = [1, .62, .10], white = [1, .97, .72];
export class GunEffects {
    private readonly mesh: EffectMesh;
    private readonly smoke: EffectMesh;
    constructor(parent: Node, private readonly racers: readonly Racer[], private readonly battle: GunBattle) {
        this.mesh = new EffectMesh(parent, 'Weapon flashes, bright projectiles and explosions', 16000, 30000, '#ffffff', true);
        this.smoke = new EffectMesh(parent, 'Grenade blast smoke', 2000, 6000, '#ffffff');
    }
    update(camera: Node): void {
        this.mesh.begin();
        this.smoke.begin();
        for (const { car, gun } of this.racers) {
            if (!car.active || gun.family !== 'sniper' || gun.aimRemaining <= 0) continue;
            const target = this.racers.find(r => r.id === gun.targetId && r.car.active);
            if (!target) continue;
            const muzzle = weaponMuzzle('sniper'), x = car.x + Math.sin(gun.aimAngle) * muzzle.forward;
            const z = car.z - Math.cos(gun.aimAngle) * muzzle.forward, height = muzzle.height + weaponRoofOffset(car.vehicle.id) + .11;
            const tx = target.car.x, tz = target.car.z, ty = 1.3 + weaponRoofOffset(target.car.vehicle.id);
            this.streak(x, height, z, tx, ty, tz, .13, .32, [1, .015, .015], camera.right, camera.up);
            this.streak(x, height, z, tx, ty, tz, .035, 1, [1, .04, .025], camera.right, camera.up);
            this.cloud(this.mesh, tx, ty, tz, .30, .95, [1, .015, .015], camera.right, camera.up);
            // Two short crosshair bars make the locked car obvious from the race camera.
            this.streak(tx - .42, ty, tz, tx + .42, ty, tz, .045, .95, [1, .025, .025], camera.right, camera.up);
            this.streak(tx, ty, tz - .42, tx, ty, tz + .42, .045, .95, [1, .025, .025], camera.right, camera.up);
        }
        for (const { car, gun } of this.racers) {
            if (!car.active || gun.flash <= 0 || gun.family === 'flame') continue;
            const angle = gun.family === 'sniper' ? gun.aimAngle : car.heading;
            const sin = Math.sin(angle), cos = Math.cos(angle);
            weaponBarrels(gun.family, gun.level).forEach((side, index) => {
                const muzzle = weaponMuzzle(gun.family, index);
                const x = car.x + sin * muzzle.forward + cos * side, z = car.z - cos * muzzle.forward + sin * side;
                const height = muzzle.height + weaponRoofOffset(car.vehicle.id) + .11, power = gun.flash / .075;
                this.streak(x, height, z, x + sin * (.55 + .35 * power), height, z - cos * (.55 + .35 * power),
                    .16 * power, .95, gold, camera.right, camera.up);
                this.streak(x, height + .01, z, x + sin * .45, height + .01, z - cos * .45,
                    .065 * power, 1, white, camera.right, camera.up);
            });
        }
        for (const b of this.battle.bullets) {
            if (b.kind === 'grenade' || b.kind === 'rocket') {
                this.cloud(this.mesh, b.x, b.height, b.z, .26, .40, gold, camera.right, camera.up);
                this.cloud(this.mesh, b.x, b.height, b.z, .14, 1, white, camera.right, camera.up);
                const t = .48 / 28;
                this.streak(b.x - b.vx * t, b.height + .05, b.z - b.vz * t, b.x, b.height, b.z, .095, .8, gold, camera.right, camera.up);
                if (b.kind === 'rocket') {
                    this.streak(b.x - b.vx * .05, b.height, b.z - b.vz * .05, b.x, b.height, b.z, .22, .7, [1, .28, .03], camera.right, camera.up);
                    this.cloud(this.smoke, b.x - b.vx * .065, b.height, b.z - b.vz * .065, .25, .24, [.35, .37, .40], camera.right, camera.up);
                }
            } else {
                const length = (b.kind === 'shotgun' ? .85 : 1.8) / Math.hypot(b.vx, b.vz);
                const ax = b.x - b.vx * length, az = b.z - b.vz * length;
                const radius = b.kind === 'shotgun' ? .12 : .18;
                this.streak(ax, b.height, az, b.x, b.height, b.z, radius, .9, gold, camera.right, camera.up);
                this.streak(ax, b.height + .015, az, b.x, b.height + .015, b.z, radius * .38, 1, white, camera.right, camera.up);
            }
        }
        for (const trace of this.battle.traces) {
            const fade = 1 - trace.age / .24;
            this.streak(trace.x, trace.height, trace.z, trace.tx, trace.targetHeight, trace.tz, .055 * fade, fade, [.65, .92, 1], camera.right, camera.up);
            this.cloud(this.mesh, trace.tx, trace.targetHeight, trace.tz, .35, fade, white, camera.right, camera.up);
        }
        for (const flame of this.battle.flames) {
            const fade = 1 - flame.age / .24, sin = Math.sin(flame.angle), cos = Math.cos(flame.angle);
            // The outer orange plume covers the same six-metre cone used by the damage check.
            for (let i = 0; i <= 13; i++) {
                const distance = flame.length * i / 13, radius = .12 + distance * Math.tan(flame.spread);
                const wobble = Math.sin(i * 2.4 + flame.sequence * 1.7) * radius * .16;
                const x = flame.x + sin * distance + cos * wobble, z = flame.z - cos * distance + sin * wobble;
                const y = flame.height - Math.min(.65, distance * .11) + Math.sin(i + flame.sequence) * .08;
                this.cloud(this.mesh, x, y, z, radius, fade * .29, [1, .19 + .20 * (1 - i / 13), .025], camera.right, camera.up);
                if (i < 10) this.cloud(this.mesh, x, y, z, radius * .43, fade * .7, [1, .73, .14], camera.right, camera.up);
                if (i < 2) this.cloud(this.mesh, x, y, z, .13, fade, [.30, .65, 1], camera.right, camera.up);
            }
        }
        for (const burn of this.battle.burns) {
            if (!burn.target.active) continue;
            const car = burn.target, flicker = Math.sin(burn.remaining * 41);
            for (const side of [-1, 1]) this.cloud(this.mesh, car.x + side * .55, 1.3 + flicker * .12, car.z, .38,
                Math.min(1, burn.remaining * 3) * .65, [1, .36, .04], camera.right, camera.up);
        }
        for (const hit of this.battle.impacts) {
            const fade = 1 - hit.age / .18;
            for (let i = 0; i < 5; i++) {
                const angle = i * Math.PI * 2 / 5 + hit.sequence * 1.7;
                const radius = .12 + hit.age * 4, dx = Math.cos(angle), dz = Math.sin(angle);
                this.streak(hit.x + dx * radius, hit.height - hit.age * 1.5, hit.z + dz * radius,
                    hit.x + dx * (radius + .25 * fade), hit.height + .07, hit.z + dz * (radius + .25 * fade),
                    .035 * fade, fade, white, camera.right, camera.up);
            }
        }
        for (const blast of this.battle.explosions) {
            const fade = Math.max(0, 1 - blast.age / .36), grow = 1 - Math.exp(-blast.age * 16);
            const radius = .4 + blast.radius * grow;
            if (fade > 0) {
                this.cloud(this.mesh, blast.x, .65, blast.z, .6 + grow * .9, fade * .85, gold, camera.right, camera.up);
                this.cloud(this.mesh, blast.x, .69, blast.z, .3 + grow * .45, fade, white, camera.right, camera.up);
                for (let i = 0; i < 16; i++) {
                    const a = i * Math.PI / 8, b = (i + 1) * Math.PI / 8;
                    const start = this.mesh.vertex(blast.x + Math.cos(a) * radius, .18, blast.z + Math.sin(a) * radius, fade * .65, gold);
                    this.mesh.vertex(blast.x + Math.cos(b) * radius, .18, blast.z + Math.sin(b) * radius, fade * .65, gold);
                    this.mesh.vertex(blast.x + Math.cos(b) * (radius + .15), .18, blast.z + Math.sin(b) * (radius + .15), 0, gold);
                    this.mesh.vertex(blast.x + Math.cos(a) * (radius + .15), .18, blast.z + Math.sin(a) * (radius + .15), 0, gold);
                    this.mesh.triangle(start, start + 2, start + 1); this.mesh.triangle(start, start + 3, start + 2);
                }
            }
            for (let i = 0; i < 5; i++) {
                const a = i * Math.PI * 2 / 5 + blast.sequence, spread = .20 + blast.age * 1.4;
                this.cloud(this.smoke, blast.x + Math.cos(a) * spread, .65 + blast.age * 1.7,
                    blast.z + Math.sin(a) * spread, .40 + blast.age * .85,
                    .48 * Math.min(1, blast.age * 15) * (1 - blast.age / .58), [.25, .27, .27], camera.right, camera.up);
            }
        }
        this.mesh.flush();
        this.smoke.flush();
    }
    reset(): void { this.mesh.begin(); this.mesh.flush(); this.smoke.begin(); this.smoke.flush(); }
    destroy(): void { this.mesh.destroy(); this.smoke.destroy(); }
    private cloud(mesh: EffectMesh, x: number, y: number, z: number, radius: number, alpha: number,
        color: readonly number[], right: Vec3, up: Vec3): void {
        const first = mesh.vertex(x, y, z, alpha, color);
        for (let i = 0; i < 10; i++) {
            const a = i * Math.PI / 5, u = Math.cos(a) * radius, v = Math.sin(a) * radius;
            mesh.vertex(x + right.x * u + up.x * v, y + right.y * u + up.y * v, z + right.z * u + up.z * v, 0, color);
        }
        for (let i = 0; i < 10; i++) mesh.triangle(first, first + 1 + i, first + 1 + (i + 1) % 10);
    }
    private streak(ax: number, ay: number, az: number, bx: number, by: number, bz: number,
        radius: number, alpha: number, color: readonly number[], right: Vec3, viewUp: Vec3): void {
        // Crossed quads keep a tracer readable for every track heading.
        for (const up of [viewUp, right]) {
            const i = this.mesh.vertex(ax - up.x * radius, ay - up.y * radius, az - up.z * radius, alpha * .3, color);
            this.mesh.vertex(bx - up.x * radius, by - up.y * radius, bz - up.z * radius, alpha, color);
            this.mesh.vertex(bx + up.x * radius, by + up.y * radius, bz + up.z * radius, alpha, color);
            this.mesh.vertex(ax + up.x * radius, ay + up.y * radius, az + up.z * radius, alpha * .3, color);
            this.mesh.triangle(i, i + 1, i + 2); this.mesh.triangle(i, i + 2, i + 3);
        }
    }
}
