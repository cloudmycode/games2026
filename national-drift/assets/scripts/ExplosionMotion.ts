export const explosionDuration = 2.9;
export const explosionEmberCount = 52;
export const explosionShakeDuration = .45;

export interface Ember {
    // Whole edge length. The larger gameplay variant was preferred in video review.
    vx: number; vz: number; vy: number; delay: number; size: number; life: number; color: number;
}

export function explosionVariance(seed: number): number {
    const value = Math.sin(seed * 127.1 + 73.4) * 43758.5453;
    return value - Math.floor(value);
}

export function explosionEmbers(id: number): readonly Ember[] {
    return Array.from({ length: explosionEmberCount }, (_, i) => {
        const seed = id * 241 + i;
        const angle = i * 2.39996 + explosionVariance(seed + 37) * .6;
        const speed = .9 + explosionVariance(seed + 1) * 6;
        return {
            vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
            vy: 3.8 + explosionVariance(seed + 91) * 4, delay: explosionVariance(seed + 120) * .035,
            size: (.14 + explosionVariance(seed + 227) * .20) * 1.5,
            life: explosionDuration - .04, color: i % 4,
        };
    });
}

export function sampleEmber(p: Ember, time: number) {
    const age = time - p.delay;
    if (age < 0 || age >= p.life) return null;
    const gravity = 10, hit = (p.vy + Math.sqrt(p.vy * p.vy + 2 * gravity * .3)) / gravity;
    let height = .3 + p.vy * age - .5 * gravity * age * age;
    let landed = false, bouncing = false;
    if (age > hit) {
        const after = age - hit, bounceVelocity = p.vy * .18;
        if (after < 2 * bounceVelocity / gravity) {
            height = bounceVelocity * after - .5 * gravity * after * after;
            bouncing = true;
        } else { height = 0; landed = true; }
    }
    const travel = (1 - Math.exp(-age * 1.8)) / 1.8;
    const scale = Math.max(.2, 1 - Math.max(0, age - 1.55) / 1.3);
    return {
        x: p.vx * travel, y: .08 + p.size * .5 * scale + Math.max(0, height), z: p.vz * travel,
        alpha: Math.min(1, (p.life - age) / .42), scale,
        brightness: Math.max(.14, 1 - Math.max(0, age - 1.55) / 1.4), landed, bouncing,
    };
}

export function explosionShakeStrength(distance: number, player = false): number {
    if (player) return 1;
    return Math.max(0, Math.min(1, (16 - distance) / 10));
}

export class ExplosionShake {
    readonly offset = { x: 0, y: 0 };
    private readonly pulses: { age: number; strength: number }[] = [];

    trigger(distance: number, player = false): void {
        const strength = explosionShakeStrength(distance, player);
        if (strength <= 0) return;
        if (this.pulses.length === 4) this.pulses.shift();
        this.pulses.push({ age: 0, strength });
        this.sample();
    }

    step(dt: number): void {
        let count = 0;
        for (const pulse of this.pulses) {
            pulse.age += dt;
            if (pulse.age < explosionShakeDuration) this.pulses[count++] = pulse;
        }
        this.pulses.length = count;
        this.sample();
    }

    reset(): void { this.pulses.length = 0; this.offset.x = this.offset.y = 0; }

    private sample(): void {
        let x = 0, y = 0;
        for (const pulse of this.pulses) {
            const power = pulse.strength * (1 - pulse.age / explosionShakeDuration) ** 1.4;
            x += Math.sin(pulse.age * 2 * Math.PI * 9.5 + .6) * 7.8 * power;
            y += Math.sin(pulse.age * 2 * Math.PI * 12 + 1.1) * 4 * power;
        }
        this.offset.x = Math.max(-7.8, Math.min(7.8, x));
        this.offset.y = Math.max(-4, Math.min(4, y));
    }
}
