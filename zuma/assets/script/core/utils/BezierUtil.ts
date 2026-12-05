import { Vec2 } from 'cc';

export default class BezierUtil {
    private static origin: Vec2;
    private static vx: number;
    private static vy: number;
    private static ax: number;
    private static ay: number;
    private static acceleration: number;
    private static parallel: number;
    private static perpendicular: number;
    private static totalLength: number;
    private static steps: number;

    public static init(p0: Vec2, p1: Vec2, p2: Vec2, speed: number): number {
        this.origin = p0;
        this.vx = 2 * (p1.x - p0.x);
        this.vy = 2 * (p1.y - p0.y);
        this.ax = 2 * (p2.x - p1.x) - this.vx;
        this.ay = 2 * (p2.y - p1.y) - this.vy;
        this.acceleration = Math.hypot(this.ax, this.ay);
        if (this.acceleration > 0) {
            this.parallel = (this.vx * this.ax + this.vy * this.ay) / this.acceleration;
            this.perpendicular = Math.abs(this.vx * this.ay - this.vy * this.ax) / this.acceleration;
        }
        this.totalLength = this.lengthAt(1);
        const count = this.totalLength / speed;
        const whole = Math.floor(count);
        this.steps = whole + (count - whole > 0.5 + 1e-10 ? 1 : 0);
        return this.steps;
    }

    public static getAnchorPoint(index: number): number[] {
        if (index < 0 || index > this.steps || this.steps === 0) return [];
        const t = index === this.steps ? 1 : this.parameterAt(index / this.steps);
        const x = this.origin.x + t * (this.vx + 0.5 * t * this.ax);
        const y = this.origin.y + t * (this.vy + 0.5 * t * this.ay);
        const angle = Math.atan2(this.vy + t * this.ay, this.vx + t * this.ax) * 180 / Math.PI;
        return [x, y, angle];
    }

    private static lengthAt(t: number): number {
        if (this.acceleration === 0) return t * Math.hypot(this.vx, this.vy);
        // Integrate the magnitude of the derivative in axes parallel and perpendicular
        // to its acceleration. Collinear points avoid the logarithm singularity.
        const start = this.parallel;
        const end = start + t * this.acceleration;
        const p = this.perpendicular;
        if (p === 0) return (end * Math.abs(end) - start * Math.abs(start)) / (2 * this.acceleration);
        const area = (v: number) => v * Math.hypot(v, p) + p * p * Math.asinh(v / p);
        return (area(end) - area(start)) / (2 * this.acceleration);
    }

    private static parameterAt(fraction: number): number {
        if (this.acceleration === 0) return fraction;
        const target = fraction * this.totalLength;
        let low = 0;
        let high = 1;
        let t = fraction;
        for (let attempt = 0; attempt < 32; attempt++) {
            const error = this.lengthAt(t) - target;
            if (Math.abs(error) < 1e-8) break;
            if (error < 0) low = t;
            else high = t;
            const slope = Math.hypot(this.vx + t * this.ax, this.vy + t * this.ay);
            const next = t - error / slope;
            t = next > low && next < high ? next : (low + high) / 2;
        }
        return t;
    }
}
