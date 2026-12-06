import { Node, Vec3 } from 'cc';
import { DrivingSimulation } from './DrivingSimulation';
import { EffectMesh } from './EffectMesh';
import { clamp, HarborTrack } from './HarborTrack';
import { MudTrails, mudMarkFade, mudMarkHold } from './MudTrails';
import { spikeSites, SpikeSite } from './ObstacleSurface';

interface Particle {
    x: number; y: number; z: number; vx: number; vy: number; vz: number;
    age: number; life: number; size: number; spark: boolean;
}
const brown = [.34, .22, .13];
const groove = [.23, .15, .09];
const silver = [.84, .94, 1];
const particleLimit = 160;

export class ObstacleEffects {
    readonly trails = new MudTrails();
    private readonly trailMesh: EffectMesh;
    private readonly glintMesh: EffectMesh | null;
    private readonly particleMesh: EffectMesh;
    private readonly sites: SpikeSite[];
    private readonly particles: Particle[] = [];
    private readonly lastHits: Array<DrivingSimulation['lastHit']> = [];
    private readonly nextSplash: number[] = [];
    private clock = 0;
    private paintClock = 0;
    private sequence = 0;

    constructor(parent: Node, track: HarborTrack, private readonly cars: readonly DrivingSimulation[]) {
        this.sites = spikeSites(track).filter((_, index) => index % 3 === 0);
        this.trailMesh = new EffectMesh(parent, 'Muddy rear tire trails', 60000, 84000, '#ffffff');
        this.glintMesh = this.sites.length ? new EffectMesh(parent, 'Staggered silver spike glints', this.sites.length * 8,
            this.sites.length * 12, '#ffffff', true) : null;
        this.particleMesh = new EffectMesh(parent, 'Mud flecks and spike contact sparks', particleLimit * 4,
            particleLimit * 6, '#ffffff');
    }

    update(dt: number, camera: Node): void {
        this.clock += dt;
        this.paintClock += dt;
        this.trails.update(dt, this.cars);
        let alive = 0;
        for (const p of this.particles) {
            p.age += dt;
            if (p.age >= p.life) continue;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            p.vy -= (p.spark ? 5 : 8) * dt;
            if (p.y < .09) continue;
            this.particles[alive++] = p;
        }
        this.particles.length = alive;
        this.cars.forEach((car, id) => {
            if (this.lastHits[id] !== car.lastHit) {
                this.lastHits[id] = car.lastHit;
                if (car.lastHit?.cause === 'spikes') this.emitSparks(car);
            }
            this.nextSplash[id] = (this.nextSplash[id] || 0) - dt;
            if ((car.active || car.coasting) && car.speed > 3 && car.rearWet.some(Boolean) && this.nextSplash[id] <= 0) {
                this.emitSplash(car);
                this.nextSplash[id] = .11 + id * .008;
            }
        });
        if (this.paintClock >= 1 / 30) {
            this.paintClock = 0;
            this.drawTrails();
        }
        this.drawGlints(camera.right, camera.up);
        this.drawParticles(camera.right, camera.up);
    }

    breakTrails(): void { this.trails.breakTrails(); }

    reset(): void {
        this.trails.reset();
        this.particles.length = this.lastHits.length = this.nextSplash.length = 0;
        this.clock = this.paintClock = this.sequence = 0;
        for (const mesh of [this.trailMesh, this.glintMesh, this.particleMesh]) { mesh?.begin(); mesh?.flush(); }
    }

    destroy(): void {
        this.trailMesh.destroy(); this.glintMesh?.destroy(); this.particleMesh.destroy();
    }

    private roadQuad(ax: number, az: number, bx: number, bz: number, width: number, alpha: number,
        color: readonly number[], y: number): void {
        const distance = Math.hypot(bx - ax, bz - az);
        if (distance < .001) return;
        const rx = -(bz - az) / distance * width, rz = (bx - ax) / distance * width;
        const mesh = this.trailMesh;
        const i = mesh.vertex(ax - rx, y, az - rz, alpha, color);
        mesh.vertex(bx - rx, y, bz - rz, alpha, color);
        mesh.vertex(bx + rx, y, bz + rz, alpha, color);
        mesh.vertex(ax + rx, y, az + rz, alpha, color);
        mesh.triangle(i, i + 2, i + 1); mesh.triangle(i, i + 3, i + 2);
    }

    private drawTrails(): void {
        this.trailMesh.begin();
        for (const mark of this.trails.marks) {
            const fade = clamp(1 - (this.trails.clock - mark.born - mudMarkHold) / mudMarkFade, 0, 1);
            const alpha = mark.alpha * fade;
            const { ax, az, bx, bz, width } = mark;
            this.roadQuad(ax, az, bx, bz, width, alpha, brown, .094);
            const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
            const rx = -dz / length * width, rz = dx / length * width;
            const mx = (ax + bx) * .5, mz = (az + bz) * .5;
            for (const side of [-1, 1]) {
                this.roadQuad(mx + rx * side, mz + rz * side, mx + dx * .24, mz + dz * .24,
                    .018, alpha * .47, groove, .096);
            }
            if (mark.sequence % 7 === 0) {
                const cx = mx + rx * 2, cz = mz + rz * 2;
                const i = this.trailMesh.vertex(cx - .035, .095, cz - .025, alpha * .6, brown);
                this.trailMesh.vertex(cx, .095, cz + .04, alpha * .6, brown);
                this.trailMesh.vertex(cx + .03, .095, cz - .025, alpha * .6, brown);
                this.trailMesh.triangle(i, i + 1, i + 2);
            }
        }
        this.trailMesh.flush();
    }

    private diamond(mesh: EffectMesh, x: number, y: number, z: number, right: Vec3, up: Vec3,
        width: number, height: number, alpha: number, color: readonly number[]): void {
        const i = mesh.vertex(x - right.x * width, y - right.y * width, z - right.z * width, alpha, color);
        mesh.vertex(x + up.x * height, y + up.y * height, z + up.z * height, alpha, color);
        mesh.vertex(x + right.x * width, y + right.y * width, z + right.z * width, alpha, color);
        mesh.vertex(x - up.x * height, y - up.y * height, z - up.z * height, alpha, color);
        mesh.triangle(i, i + 2, i + 1); mesh.triangle(i, i + 3, i + 2);
    }

    private drawGlints(right: Vec3, up: Vec3): void {
        const mesh = this.glintMesh;
        if (!mesh) return;
        mesh.begin();
        this.sites.forEach((site, index) => {
            const period = .83 + .075 * (index % 5);
            const phase = (this.clock + index * .317) % period;
            if (phase > .18) return;
            const intensity = Math.sin(phase / .18 * Math.PI);
            const size = (.15 + .025 * (index % 3)) * intensity;
            this.diamond(mesh, site.x, site.height + .02, site.z, right, up, .027, size, intensity, silver);
            this.diamond(mesh, site.x, site.height + .02, site.z, right, up, size, .027, intensity, silver);
        });
        mesh.flush();
    }

    private emitSplash(car: DrivingSimulation): void {
        const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
        car.rearWet.forEach((wet, wheel) => {
            if (!wet || this.particles.length >= particleLimit) return;
            const side = wheel === 0 ? -1 : 1, wave = Math.sin(++this.sequence * 2.4);
            this.particles.push({
                x: car.x - car.vehicle.rearAxle * sin + side * car.vehicle.halfTrack * cos,
                z: car.z + car.vehicle.rearAxle * cos + side * car.vehicle.halfTrack * sin, y: .18,
                vx: car.vx * .12 - sin * 1.3 + side * cos * .6,
                vz: car.vz * .12 + cos * 1.3 + side * sin * .6,
                vy: 1.1 + .55 * wave, age: 0, life: .34 + .09 * wave, size: .07 + .02 * wave, spark: false,
            });
        });
    }

    private emitSparks(car: DrivingSimulation): void {
        for (let i = 0; i < 5 && this.particles.length < particleLimit; i++) {
            const angle = car.heading + i * 2.4, side = i % 2 ? -1 : 1;
            this.particles.push({
                x: car.x + side * car.vehicle.halfTrack * Math.cos(car.heading),
                z: car.z + side * car.vehicle.halfTrack * Math.sin(car.heading), y: .24,
                vx: Math.sin(angle) * 3, vz: Math.cos(angle) * 3, vy: 1.8 + .3 * i,
                age: 0, life: .14 + .012 * i, size: .08 + .01 * i, spark: true,
            });
        }
    }

    private drawParticles(right: Vec3, up: Vec3): void {
        this.particleMesh.begin();
        for (const p of this.particles) {
            const alpha = 1 - p.age / p.life;
            this.diamond(this.particleMesh, p.x, p.y, p.z, right, up, p.size * (p.spark ? .35 : 1),
                p.size * (p.spark ? 2 : .85), alpha * (p.spark ? 1 : .8), p.spark ? silver : brown);
        }
        this.particleMesh.flush();
    }
}
