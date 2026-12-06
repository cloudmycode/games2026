import { MountainRoad, RoadRoute } from './MountainRoad';
import { courseRules } from './CourseRules';
import { windmillCourse, windmillLayout } from './WindmillCourse';
import { townCourse, townLayout } from './TownCourse';
import { oasisCourse, oasisLayout } from './OasisCourse';
import { snowCourse,snowLayout } from './SnowCourse';
import { twilightCourse,twilightLayout } from './TwilightCourse';

export interface Point {
    x: number;
    z: number;
}

export interface TrackPoint extends Point {
    tx: number;
    tz: number;
    distance: number;
}

export interface TrackPosition extends TrackPoint {
    lateral: number;
    route?: RoadRoute;
}

export interface Hazard {
    kind: 'mud' | 'spikes';
    start: number;
    end: number;
    inside: number;
    outside: number;
}

export type TrackId = 'harbor' | 'quarry' | 'mountain' | 'windmill' | 'town' | 'oasis' | 'snow' | 'twilight';
export const trackOrder: readonly TrackId[] = ['harbor', 'quarry', 'mountain', 'windmill', 'town', 'oasis', 'snow', 'twilight'];

export const trackNames: Record<TrackId, string> = { harbor: '货柜港', quarry: '赤土采石场', mountain: '盘山公路', windmill: '稻香风车村', town:'青石河湾镇', oasis:'赤沙绿洲', snow:'雪松湖畔', twilight:'暮光环城' };

interface Fork {
    start: number;
    end: number;
    halfWidth: number;
}

const layout: Point[] = [
    { x: -28, z: 23 }, { x: 20, z: 23 }, { x: 40, z: 17 },
    { x: 48, z: 4 }, { x: 39, z: -7 }, { x: 20, z: -7 },
    { x: 8, z: -16 }, { x: -5, z: -25 }, { x: -29, z: -25 },
    { x: -49, z: -15 }, { x: -49, z: 6 },
];
const quarryLayout: Point[] = [
    { x: -33, z: 25 }, { x: -5, z: 31 }, { x: 23, z: 30 }, { x: 44, z: 22 },
    { x: 54, z: 8 }, { x: 53, z: -9 }, { x: 42, z: -23 }, { x: 21, z: -29 },
    { x: 1, z: -25 }, { x: -16, z: -16 }, { x: -35, z: -19 }, { x: -52, z: -26 },
    { x: -63, z: -15 }, { x: -61, z: 2 }, { x: -52, z: 16 },
];
const steps = 14;

function spline(a: number, b: number, c: number, d: number, t: number): number {
    return 0.5 * ((2 * b) + (-a + c) * t
        + (2 * a - 5 * b + 4 * c - d) * t * t
        + (-a + 3 * b - 3 * c + d) * t * t * t);
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

export class HarborTrack {
    readonly cityPass:{start:number;end:number;halfWidth:number;transition:number}|null=null;
    readonly snowBridge:{start:number;end:number;halfWidth:number;transition:number}|null=null;
    readonly layoutScale: number = 1;
    readonly mountain: MountainRoad | null;
    readonly name: string;
    readonly halfWidth: number;
    readonly laps: number;
    readonly fork: Fork | null;
    readonly samples: TrackPoint[] = [];
    readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    readonly length: number;
    readonly gates: TrackPoint[];
    readonly hazards: Hazard[];

    constructor(readonly id: TrackId = 'harbor') {
        this.mountain = id === 'mountain' ? new MountainRoad() : null;
        if (this.mountain) {
            const road = this.mountain;
            this.name = trackNames[id]; this.halfWidth = 5.5; this.laps = courseRules[id].laps; this.fork = null;
            this.samples.push(...road.main.slice(0, -1)); this.length = road.length; this.bounds = road.bounds;
            this.gates = road.gateDistances.map(d => road.at(d));
            this.hazards = [
                { kind: 'mud', start: road.turns[0].start + 4, end: road.turns[0].end - 3, inside: 1.8, outside: 5.1 },
                { kind: 'spikes', start: road.turns[1].end + 4, end: road.turns[1].end + 6.5, inside: -5.1, outside: -1.6 },
                { kind: 'mud', start: road.turns[2].start + 3, end: road.turns[2].end - 3, inside: 2.0, outside: 5.1 },
                { kind: 'spikes', start: 51 * courseRules[id].scale, end: 54 * courseRules[id].scale, inside: 1.4, outside: 5.1 },
            ];
            return;
        }
        const quarry = id === 'quarry', village = id === 'windmill', town = id === 'town', oasis = id === 'oasis', snow = id === 'snow', city = id === 'twilight';
        this.name = trackNames[id];
        this.halfWidth = village || town || oasis || snow || city ? 5.5 : quarry ? 8.65 : 6.8;
        this.laps = courseRules[id].laps;
        const scale = courseRules[id].scale;
        this.fork = quarry ? { start: 63 * scale, end: 142 * scale, halfWidth: 1.12 } : null;
        const points = (city ? twilightLayout : snow ? snowLayout : oasis ? oasisLayout : town ? townLayout : village ? windmillLayout : quarry ? quarryLayout : layout).map(p => ({ x: p.x * scale, z: p.z * scale }));
        const n = points.length;
        for (let i = 0; i < n; i++) {
            const a = points[(i + n - 1) % n];
            const b = points[i];
            const c = points[(i + 1) % n];
            const d = points[(i + 2) % n];
            for (let step = 0; step < steps; step++) {
                const t = step / steps;
                const smooth=(a:number,b:number,c:number,d:number):number=>((1-t)**3*a+(3*t**3-6*t*t+4)*b+(-3*t**3+3*t*t+3*t+1)*c+t**3*d)/6;
                const x = town || oasis || snow || city ? smooth(a.x,b.x,c.x,d.x) : spline(a.x, b.x, c.x, d.x, t);
                const z = town || oasis || snow || city ? smooth(a.z,b.z,c.z,d.z) : spline(a.z, b.z, c.z, d.z, t);
                const previous = this.samples[this.samples.length - 1];
                const distance = previous ? previous.distance + Math.hypot(x - previous.x, z - previous.z) : 0;
                this.samples.push({ x, z, distance, tx: 0, tz: 0 });
            }
        }
        const first = this.samples[0];
        const last = this.samples[this.samples.length - 1];
        const bakedLength = last.distance + Math.hypot(first.x - last.x, first.z - last.z);
        const fit = city ? twilightCourse.targetLength / bakedLength : snow ? snowCourse.targetLength / bakedLength : oasis ? oasisCourse.targetLength / bakedLength : town ? townCourse.targetLength / bakedLength : village ? windmillCourse.targetLength / bakedLength : 1;
        this.layoutScale=fit*scale;
        if (village || town || oasis || snow || city) for (const p of this.samples) { p.x *= fit; p.z *= fit; p.distance *= fit; }
        this.length = bakedLength * fit;
        const count = this.samples.length;
        for (let i = 0; i < count; i++) {
            const prev = this.samples[(i + count - 1) % count];
            const next = this.samples[(i + 1) % count];
            const dx = next.x - prev.x;
            const dz = next.z - prev.z;
            const magnitude = Math.hypot(dx, dz);
            this.samples[i].tx = dx / magnitude;
            this.samples[i].tz = dz / magnitude;
        }
        const xs = this.samples.map(point => point.x);
        const zs = this.samples.map(point => point.z);
        this.bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
        if(snow){const b=snowCourse.bridge,d=this.project(b.x*this.layoutScale,b.z*this.layoutScale).distance;this.snowBridge={start:d-b.length/2,end:d+b.length/2,halfWidth:b.halfWidth,transition:b.transition};}
        if(city){const b=twilightCourse.pass,d=this.project(b.x*this.layoutScale,b.z*this.layoutScale).distance;this.cityPass={start:d-b.length/2,end:d+b.length/2,halfWidth:b.halfWidth,transition:b.transition};}
        this.gates = (city ? [0,.12,.25,.38,.51,.64,.77,.90] : snow ? [0,.12,.25,.38,.51,.64,.77,.90] : oasis ? [0,.12,.25,.38,.51,.64,.77,.90] : town ? [0,.14,.27,.40,.53,.66,.78,.90] : village ? [0, .16, .30, .44, .59, .74, .88] : quarry ? [0, .18, .31, .49, .67, .84] : [0, .21, .42, .63, .83])
            .map(part => this.at(this.length * part));
        this.hazards = oasis || snow || city ? [] : town ? [
            { kind:'mud',start:this.length*.27,end:this.length*.285,inside:2.8,outside:5.1 },
            { kind:'mud',start:this.length*.76,end:this.length*.775,inside:-5.1,outside:-2.8 },
        ] : village ? [
            // Partial muddy shoulders leave a wide dry line; the S is unobstructed.
            { kind: 'mud', start: this.length * .295, end: this.length * .32, inside: 2.6, outside: 5.1 },
            { kind: 'mud', start: this.length * .63, end: this.length * .655, inside: -5.1, outside: -2.6 },
        ] : quarry ? [
            { kind: 'mud', start: 86 * scale, end: 98 * scale, inside: -8.18, outside: -1.74 },
            { kind: 'spikes', start: 168 * scale, end: 172 * scale, inside: 2.35, outside: 8.23 },
            { kind: 'mud', start: this.length * .76, end: this.length * .80, inside: -8.10, outside: -2.0 },
            { kind: 'spikes', start: this.length * .90, end: this.length * .915, inside: -2.8, outside: .4 },
        ] : [
            { kind: 'mud', start: .218 * this.length, end: .278 * this.length, inside: -5.9, outside: -1.25 },
            { kind: 'spikes', start: .62 * this.length, end: .635 * this.length, inside: 2.15, outside: 5.65 },
        ];
    }

    medianWidth(distance: number): number {
        if (!this.fork) return 0;
        const { start, end, halfWidth } = this.fork;
        return halfWidth * clamp(Math.min(distance - start, end - distance) / 7, 0, 1);
    }

    laneClearance(distance: number, lateral: number, route: RoadRoute = 'main'): number {
        const median = this.medianWidth(distance);
        const edge = this.widthAt(distance, route) - Math.abs(lateral);
        return median > 0 ? Math.min(edge, Math.abs(lateral) - median) : edge;
    }

    widthAt(distance: number, route: RoadRoute = 'main'): number {
        if(this.snowBridge||this.cityPass){const b=(this.snowBridge??this.cityPass)!,d=((distance%this.length)+this.length)%this.length;
            const blend=clamp(Math.min(d-b.start+b.transition,b.end+b.transition-d)/b.transition,0,1);
            const smooth=blend*blend*(3-2*blend);return this.halfWidth+(b.halfWidth-this.halfWidth)*smooth;
        }
        return this.mountain?.widthAt(distance, route) ?? this.halfWidth;
    }

    at(distance: number, route: RoadRoute = 'main'): TrackPoint {
        if (this.mountain) return this.mountain.at(distance, route);
        const along = ((distance % this.length) + this.length) % this.length;
        const index = this.samples.findIndex(sample => sample.distance > along);
        const previous = index < 0 ? this.samples[this.samples.length - 1] : this.samples[index - 1];
        const next = index < 0 ? this.samples[0] : this.samples[index];
        const end = index < 0 ? this.length : next.distance;
        const ratio = (along - previous.distance) / (end - previous.distance);
        const tx = previous.tx + (next.tx - previous.tx) * ratio;
        const tz = previous.tz + (next.tz - previous.tz) * ratio;
        const magnitude = Math.hypot(tx, tz);
        return {
            x: previous.x + (next.x - previous.x) * ratio,
            z: previous.z + (next.z - previous.z) * ratio,
            tx: tx / magnitude,
            tz: tz / magnitude,
            distance: along,
        };
    }

    project(x: number, z: number, hint?: number, route: RoadRoute = 'main'): TrackPosition {
        if (this.mountain) return this.mountain.project(x, z, hint, route);
        let bestSquared = Infinity;
        let position: TrackPosition = { ...this.samples[0], lateral: 0 };
        for (let i = 0; i < this.samples.length; i++) {
            const a = this.samples[i];
            const b = this.samples[(i + 1) % this.samples.length];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const length = i + 1 < this.samples.length ? b.distance - a.distance : this.length - a.distance;
            const ratio = clamp(((x - a.x) * dx + (z - a.z) * dz) / (length * length), 0, 1);
            const cx = a.x + dx * ratio;
            const cz = a.z + dz * ratio;
            const ox = x - cx;
            const oz = z - cz;
            const squared = ox * ox + oz * oz;
            if (squared < bestSquared) {
                bestSquared = squared;
                const tx = dx / length;
                const tz = dz / length;
                position = { x: cx, z: cz, tx, tz, distance: a.distance + length * ratio, lateral: -ox * tz + oz * tx };
            }
        }
        return position;
    }

    crossingFraction(gate: TrackPoint, from: Point, to: Point): number | null {
        const before = (from.x - gate.x) * gate.tx + (from.z - gate.z) * gate.tz;
        const after = (to.x - gate.x) * gate.tx + (to.z - gate.z) * gate.tz;
        if (before > 0 || after <= 0) return null;

        const ratio = -before / (after - before);
        const x = from.x + (to.x - from.x) * ratio;
        const z = from.z + (to.z - from.z) * ratio;
        const lateral = -(x - gate.x) * gate.tz + (z - gate.z) * gate.tx;
        return Math.abs(lateral) <= this.halfWidth ? ratio : null;
    }

    crossed(gate: TrackPoint, from: Point, to: Point): boolean {
        return this.crossingFraction(gate, from, to) !== null;
    }
}
