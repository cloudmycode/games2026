import { DrivingSimulation } from './DrivingSimulation';
import { mudCarryDistance } from './ObstacleSurface';

export const mudMarkHold = 12;
export const mudMarkFade = 3;
const spacing = .26;
const markLimit = 4000;

interface WheelPose { x: number; z: number; mud: number; }
interface Pose { epoch: number; wheels: WheelPose[]; }
export interface MudMark {
    ax: number; az: number; bx: number; bz: number;
    width: number; alpha: number; born: number; sequence: number;
}

// Deposits have independent lifetimes. Crossing a previous trail only adds new deposits.
export class MudTrails {
    readonly marks: MudMark[] = [];
    clock = 0;
    private previous: Array<Pose | null> = [];
    private sequence = 0;

    update(dt: number, cars: readonly DrivingSimulation[]): void {
        this.clock += dt;
        let alive = 0;
        for (const mark of this.marks) {
            if (this.clock - mark.born < mudMarkHold + mudMarkFade) this.marks[alive++] = mark;
        }
        this.marks.length = alive;
        cars.forEach((car, id) => this.record(car, id));
    }

    breakTrails(): void { this.previous.length = 0; }

    reset(): void {
        this.breakTrails();
        this.marks.length = 0;
        this.clock = this.sequence = 0;
    }

    private record(car: DrivingSimulation, id: number): void {
        const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
        const pose: Pose = { epoch: car.mudEpoch, wheels: [-1, 1].map((side, wheel) => ({
            x: car.x - car.vehicle.rearAxle * sin + side * car.vehicle.halfTrack * cos,
            z: car.z + car.vehicle.rearAxle * cos + side * car.vehicle.halfTrack * sin,
            mud: car.rearMud[wheel] / mudCarryDistance,
        })) };
        const old = this.previous[id];
        if (!old || old.epoch !== pose.epoch || car.destroyed || (!car.active && !car.coasting)) {
            this.previous[id] = pose;
            return;
        }
        for (let wheel = 0; wheel < 2; wheel++) {
            const a = old.wheels[wheel], b = pose.wheels[wheel];
            const distance = Math.hypot(b.x - a.x, b.z - a.z);
            if (distance < spacing) continue;
            old.wheels[wheel] = b;
            if (distance > 3 || Math.max(a.mud, b.mud) <= 0 || car.speed < .3) continue;
            const parts = Math.ceil(distance / spacing);
            for (let part = 0; part < parts; part++) {
                const t = (part + .5) / parts;
                const mud = Math.max(0, a.mud + (b.mud - a.mud) * t);
                if (mud <= .015 || this.marks.length >= markLimit) continue;
                const sequence = this.sequence++;
                const drying = Math.max(0, (.75 - mud) / .75);
                // Deep continuous tracks for the first 3 m; then increasing gaps in the tread.
                if (drying > .65 && sequence % 4 === 0) continue;
                const gap = .035 + .56 * drying;
                const start = (part + gap * .5) / parts;
                const end = (part + 1 - gap * .5) / parts;
                this.marks.push({
                    ax: a.x + (b.x - a.x) * start, az: a.z + (b.z - a.z) * start,
                    bx: a.x + (b.x - a.x) * end, bz: a.z + (b.z - a.z) * end,
                    width: .15 * (.38 + .62 * mud), alpha: .16 + .43 * mud,
                    born: this.clock, sequence,
                });
            }
        }
    }
}
