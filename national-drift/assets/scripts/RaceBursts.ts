import { Node } from 'cc';
import { EffectMesh } from './EffectMesh';
import { Racer } from './RaceSession';
import { Ember, explosionDuration, explosionEmbers, explosionVariance as variance, ExplosionShake, sampleEmber } from './ExplosionMotion';

interface Blast { x: number; z: number; id: number; age: number; embers: readonly Ember[]; }

// Separate face colors preserve the cube silhouette without per-particle lights or nodes.
const corners = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
const faces = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]];
const faceLight = [.88, .64, .72, .56, 1, .42];
const fireColors = [[1, .34, .025], [1, .14, .015], [1, .64, .075], [.9, .08, .008]];
const flashColors = [[1, .22, .015], [1, .51, .045], [1, .88, .36]];
const soot = [.16, .18, .17], groundSoot = [.07, .085, .08];

export class RaceBursts {
    readonly shake = new ExplosionShake();
    private readonly cubes: EffectMesh;
    private readonly flare: EffectMesh;
    private readonly smoke: EffectMesh;
    private readonly exploded = new Set<number>();
    private readonly blasts: Blast[] = [];
    private readonly tint = [1, 1, 1];

    constructor(parent: Node, capacity: number) {
        this.smoke = new EffectMesh(parent, 'Pixel wreck smoke and square ground shadows', capacity * 700, capacity * 1100, '#ffffff');
        this.cubes = new EffectMesh(parent, '52 orange-red pixel fire cubes per wreck', capacity * 1400, capacity * 2100, '#ffffff');
        this.flare = new EffectMesh(parent, 'Compact square flash and cube glow', capacity * 1400, capacity * 2100, '#ffffff', true);
    }

    update(racers: readonly Racer[], dt: number, _camera: Node): void {
        this.shake.step(dt);
        let count = 0;
        for (const blast of this.blasts) {
            blast.age += dt;
            if (blast.age < explosionDuration) this.blasts[count++] = blast;
        }
        this.blasts.length = count;
        for (const { id, car } of racers) {
            if (!car.destroyed || this.exploded.has(id)) continue;
            this.exploded.add(id);
            this.blasts.push({ id, x: car.x, z: car.z, age: 0, embers: explosionEmbers(id) });
            const player = racers[0].car;
            this.shake.trigger(Math.hypot(car.x - player.x, car.z - player.z), id === 0);
        }
        this.cubes.begin(); this.flare.begin(); this.smoke.begin();
        for (const blast of this.blasts) this.drawBlast(blast);
        this.smoke.flush(); this.cubes.flush(); this.flare.flush();
    }

    reset(): void {
        this.shake.reset(); this.exploded.clear(); this.blasts.length = 0;
        this.cubes.begin(); this.flare.begin(); this.smoke.begin();
        this.cubes.flush(); this.flare.flush(); this.smoke.flush();
    }

    destroy(): void { this.cubes.destroy(); this.flare.destroy(); this.smoke.destroy(); }

    private drawBlast({ id, x, z, age, embers }: Blast): void {
        if (age < .14) for (let i = 0; i < 3; i++) {
            this.cube(this.flare, x, .7 + i * .16, z, (1.2 - i * .34) * (1 - age / .14),
                i * .27, .07, .76, flashColors[i], 1, false);
        }
        this.shadow(x, z, 1.65, .25 * Math.max(0, 1 - age / explosionDuration));
        for (let i = 0; i < 6; i++) {
            const seed = id * 83 + i, t = Math.max(0, age - .08 - i * .02);
            const alpha = Math.min(1, t * 4) * Math.max(0, 1 - t / 2.2) * .26;
            if (alpha <= 0) continue;
            const angle = i * Math.PI / 3 + variance(seed), spread = .3 + t * .55;
            this.cube(this.smoke, x + Math.cos(angle) * spread, .6 + t * .9, z + Math.sin(angle) * spread,
                .35 + t * .22, angle + t * .15, .12, alpha, soot, 1);
        }
        for (let i = 0; i < embers.length; i++) {
            const ember = embers[i], p = sampleEmber(ember, age);
            if (!p) continue;
            const px = x + p.x, pz = z + p.z, color = fireColors[ember.color];
            const size = ember.size * .5 * p.scale, spin = age * (i % 2 ? 2 : -2);
            // Settle upright after the bounce so every cube rests on the road surface.
            const tilt = p.landed ? 0 : Math.sin(age * 3 + i) * .35;
            this.shadow(px, pz, size * 1.15, .15 * p.alpha / (1 + p.y * .3));
            this.cube(this.cubes, px, p.y, pz, size, spin, tilt, p.alpha, color, p.brightness);
            this.cube(this.flare, px, p.y, pz, size * 1.6, spin, tilt, .065 * p.alpha,
                color, p.brightness, false);
        }
    }

    private cube(mesh: EffectMesh, x: number, y: number, z: number, size: number, yaw: number, tilt: number,
        alpha: number, color: readonly number[], brightness: number, shaded = true): void {
        const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let face = 0; face < faces.length; face++) {
            const light = brightness * (shaded ? faceLight[face] : 1);
            this.tint[0] = color[0] * light; this.tint[1] = color[1] * light; this.tint[2] = color[2] * light;
            let start = 0;
            for (let i = 0; i < 4; i++) {
                const p = corners[faces[face][i]], lx = p[0] * size, ly = (p[1] * ct - p[2] * st) * size,
                    lz = (p[1] * st + p[2] * ct) * size;
                const vertex = mesh.vertex(x + lx * cy + lz * sy, y + ly, z - lx * sy + lz * cy, alpha, this.tint);
                if (i === 0) start = vertex;
            }
            mesh.triangle(start, start + 1, start + 2); mesh.triangle(start, start + 2, start + 3);
        }
    }

    private shadow(x: number, z: number, radius: number, alpha: number): void {
        const a = this.smoke.vertex(x - radius, .055, z - radius, alpha, groundSoot);
        const b = this.smoke.vertex(x - radius, .055, z + radius, alpha, groundSoot);
        const c = this.smoke.vertex(x + radius, .055, z + radius, alpha, groundSoot);
        const d = this.smoke.vertex(x + radius, .055, z - radius, alpha, groundSoot);
        this.smoke.triangle(a, b, c); this.smoke.triangle(a, c, d);
    }
}
