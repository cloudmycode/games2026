import type { Point, TrackPoint, TrackPosition } from './HarborTrack';
import { courseRules } from './CourseRules';

export type RoadRoute = 'main' | 'outer';
interface Sample extends TrackPoint { travel: number; }
export interface RoadPosition extends TrackPosition { route: RoadRoute; }
const limit = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

class Sketch {
    readonly points: Point[] = [];
    constructor(x: number, z: number) { this.points.push({ x, z }); }
    line(x: number, z: number): this {
        const a = this.points[this.points.length - 1], n = Math.max(1, Math.ceil(Math.hypot(x - a.x, z - a.z) / 8));
        for (let i = 1; i <= n; i++) this.points.push({ x: a.x + (x - a.x) * i / n, z: a.z + (z - a.z) * i / n });
        return this;
    }
    curve(cx: number, cz: number, x: number, z: number, dx?: number, dz?: number): this {
        const a = this.points[this.points.length - 1];
        for (let i = 1; i <= 32; i++) {
            const t = i / 32, u = 1 - t;
            this.points.push(dx === undefined ? { x: u * u * a.x + 2 * u * t * cx + t * t * x,
                z: u * u * a.z + 2 * u * t * cz + t * t * z }
                : { x: u ** 3 * a.x + 3 * u * u * t * cx + 3 * u * t * t * x + t ** 3 * dx,
                    z: u ** 3 * a.z + 3 * u * u * t * cz + 3 * u * t * t * z + t ** 3 * dz! });
        }
        return this;
    }
}

function bake(points: Point[], loop: boolean): Sample[] {
    let travel = 0;
    return points.map((p, i) => {
        if (i) travel += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
        const a = points[i ? i - 1 : loop ? points.length - 2 : 0];
        const b = points[i + 1 < points.length ? i + 1 : loop ? 1 : i];
        const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        return { ...p, distance: travel, travel, tx: (b.x - a.x) / length, tz: (b.z - a.z) / length };
    });
}

export class MountainRoad {
    readonly main: Sample[];
    readonly outer: Sample[];
    readonly length = 390 * courseRules.mountain.scale;
    readonly outerLength: number;
    readonly start: number;
    readonly end: number;
    readonly bridgeStart: number;
    readonly bridgeEnd: number;
    readonly turns: readonly { start: number; end: number }[];
    readonly gateDistances: readonly number[];
    readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    private readonly scale: number;

    constructor() {
        const raw = new Sketch(300, 795).line(1080, 795).curve(1200, 795, 1200, 650).line(1200, 585)
            .curve(1200, 510, 1120, 510).line(650, 510).curve(600, 510, 565, 490, 565, 435)
            .curve(565, 380, 600, 360, 650, 360).line(1055, 360).curve(1105, 360, 1135, 335, 1135, 285)
            .curve(1135, 235, 1105, 210, 1055, 210).line(740, 210).line(280, 210)
            .curve(190, 210, 130, 255, 130, 330).line(130, 440).curve(130, 500, 205, 500).line(320, 500)
            .curve(370, 500, 395, 530, 395, 575).curve(395, 620, 370, 650, 320, 650)
            .line(270, 650).curve(200, 650, 200, 720).curve(200, 795, 300, 795).points;
        const length = bake(raw, true).slice(-1)[0].travel;
        this.scale = this.length / length;
        const world = (p: Point) => ({ x: (p.x - 650) * this.scale, z: (p.z - 430) * this.scale });
        this.main = bake(raw.map(world), true);
        const branch = new Sketch(740, 210).curve(700, 210, 700, 180, 700, 150)
            .curve(700, -50, 625, -50).line(365, -50).curve(300, -50, 300, 170).curve(300, 210, 280, 210).points;
        this.outer = bake(branch.map(world), false);
        this.outerLength = this.outer[this.outer.length - 1].travel;
        this.start = this.near(740, 210); this.end = this.near(280, 210);
        for (const p of this.outer) p.distance = this.start + p.travel / this.outerLength * (this.end - this.start);
        this.bridgeStart = this.near(610, 210); this.bridgeEnd = this.near(380, 210);
        this.turns = [{ start: this.near(680, 510), end: this.near(680, 360) },
            { start: this.near(1020, 360), end: this.near(1020, 210) },
            { start: this.near(290, 500), end: this.near(290, 650) }];
        this.gateDistances = [0, this.near(1200, 650), this.turns[0].end, this.turns[1].end,
            this.end + 7, this.near(205, 500), this.turns[2].end];
        const all = [...this.main, ...this.outer];
        this.bounds = { minX: Math.min(...all.map(p => p.x)), maxX: Math.max(...all.map(p => p.x)),
            minZ: Math.min(...all.map(p => p.z)), maxZ: Math.max(...all.map(p => p.z)) };
    }

    near(x: number, z: number): number {
        const px = (x - 650) * this.scale, pz = (z - 430) * this.scale;
        let result = this.main[0], distance = Infinity;
        for (const p of this.main) { const d = (p.x - px) ** 2 + (p.z - pz) ** 2; if (d < distance) { result = p; distance = d; } }
        return result.distance;
    }

    at(distance: number, route: RoadRoute = 'main'): TrackPoint {
        const d = ((distance % this.length) + this.length) % this.length;
        const samples = route === 'outer' && d >= this.start && d <= this.end ? this.outer : this.main;
        let index = samples.findIndex(p => p.distance > d);
        if (index < 1) index = samples.length - 1;
        const a = samples[index - 1], b = samples[index], t = limit((d - a.distance) / (b.distance - a.distance || 1), 0, 1);
        const tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t, n = Math.hypot(tx, tz) || 1;
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: tx / n, tz: tz / n, distance: d };
    }

    widthAt(distance: number, route: RoadRoute = 'main'): number {
        if (route === 'outer') return 5.5;
        const ramp = Math.min(distance - (this.bridgeStart - 3), this.bridgeEnd + 3 - distance) / 3;
        return 5.5 - 3.6 * limit(ramp, 0, 1);
    }

    project(x: number, z: number, hint?: number, route: RoadRoute = 'main'): RoadPosition {
        const locked = hint !== undefined && hint > this.start + 7 && hint < this.end - 7;
        let best: RoadPosition | null = null, score = Infinity;
        for (const [id, points] of [['main', this.main], ['outer', this.outer]] as const) {
            if (locked && id !== route) continue;
            for (let i = 1; i < points.length; i++) {
                const a = points[i - 1], b = points[i];
                if (hint !== undefined && Math.abs(((a.distance - hint + this.length * 1.5) % this.length) - this.length / 2) > 19) continue;
                const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
                if (len2 < 1e-8) continue;
                const t = limit(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1), cx = a.x + t * dx, cz = a.z + t * dz;
                const distance = Math.hypot(x - cx, z - cz), cost = distance + (id === route ? 0 : .28);
                if (cost >= score) continue;
                score = cost; const n = Math.sqrt(len2), tx = dx / n, tz = dz / n;
                best = { x: cx, z: cz, tx, tz, distance: a.distance + t * (b.distance - a.distance),
                    lateral: -(x - cx) * tz + (z - cz) * tx, route: id };
            }
        }
        return best ?? this.project(x, z);
    }

    openEdge(distance: number, side: number, route: RoadRoute): boolean {
        if (distance < this.start - 8 || distance > this.end + 8) return false;
        const p = this.at(distance, route), width = this.widthAt(distance, route);
        const x = p.x - p.tz * side * width, z = p.z + p.tx * side * width;
        const other = route === 'main' ? this.outer : this.main;
        for (const q of other) if (Math.hypot(x - q.x, z - q.z) < this.widthAt(q.distance, route === 'main' ? 'outer' : 'main') - .1) return true;
        return false;
    }
}
