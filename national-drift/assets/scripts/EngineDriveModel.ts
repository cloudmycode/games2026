export type EngineLayer = 'engine-idle' | 'engine-cruise' | 'engine-fast' | 'engine-top';
export const engineLayers: readonly EngineLayer[] = ['engine-idle', 'engine-cruise', 'engine-fast', 'engine-top'];
const referenceRpm = [2794.66, 3602.5, 4556.2, 4556.2];
export interface EngineInput { speed: number; topSpeed: number; throttle: boolean; brake: boolean; boost: number; }
export interface EngineFrame { rpm: number; gear: number; load: number; volume: number; cutoff: number; shifting: boolean; weights: number[]; rates: number[]; }
const limit = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smooth = (from: number, to: number, value: number) => {
    const t = limit((value - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
};
/** Virtual driveline for sound only; never changes the car's movement or upgrade values. */
export class EngineDriveModel {
    readonly frame: EngineFrame;
    private gear = 0;
    private ratio = 0;
    private shiftRemaining = 0;
    constructor() {
        this.frame = { rpm: 1050, gear: 1, load: 0, volume: .12, cutoff: 1500, shifting: false,
            weights: [1, 0, 0, 0], rates: referenceRpm.map(rpm => 1050 / rpm) };
        this.gear = 0;
        this.ratio = 0;
        this.shiftRemaining = 0;
    }
    reset() {
        this.gear = this.ratio = this.shiftRemaining = 0;
        Object.assign(this.frame, { rpm: 1050, gear: 1, load: 0, volume: .12, cutoff: 1500, shifting: false });
        this.updateLayers();
    }
    step(delta: number, input: EngineInput): EngineFrame {
        const dt = limit(Number.isFinite(delta) ? delta : 0, 0, .1), f = this.frame;
        if (dt === 0)
            return f;
        const ratio = limit(input.speed / Math.max(1, input.topSpeed), 0, 1.45);
        this.ratio += (ratio - this.ratio) * (1 - Math.exp(-dt / .07));
        const powered = !input.brake && (input.throttle || input.boost > 0);
        f.load += ((powered ? 1 : 0) - f.load) * (1 - Math.exp(-dt / (powered ? .13 : .22)));
        this.shiftRemaining = Math.max(0, this.shiftRemaining - dt);
        if (this.shiftRemaining === 0) {
            if (this.ratio > [.34, .64, .94, Infinity][this.gear]) {
                this.gear++;
                this.shiftRemaining = .14;
            }
            else if (this.gear > 0 && this.ratio < [0, .26, .55, .84][this.gear]) {
                this.gear--;
                this.shiftRemaining = .11;
            }
        }
        const lowSpeed = [0, .34, .64, .94][this.gear], highSpeed = [.34, .64, .94, 1.36][this.gear];
        const lowRpm = [1050, 4000, 4400, 4800][this.gear], highRpm = [6500, 6900, 7200, 7600][this.gear];
        const wheelRpm = lowRpm + (highRpm - lowRpm) * limit((this.ratio - lowSpeed) / (highSpeed - lowSpeed), 0, 1);
        const target = limit(1050 + (wheelRpm - 1050) * (.82 + .18 * f.load)
            + f.load * 450 * Math.pow(Math.max(0, 1 - this.ratio), 2), 1050, 7800);
        const response = this.shiftRemaining > 0 ? .065 : target > f.rpm ? .12 : .24;
        f.rpm += (target - f.rpm) * (1 - Math.exp(-dt / response));
        
        const volume = (.11 + .05 * Math.min(1.3, this.ratio) + .25 * f.load + .02 * input.boost);
        f.volume += (volume - f.volume) * (1 - Math.exp(-dt / .07));
        f.cutoff = 1400 + 6100 * f.load + 800 * this.ratio + 500 * input.boost;
        f.gear = this.gear + 1;
        f.shifting = this.shiftRemaining > 0;
        this.updateLayers();
        return f;
    }
    private updateLayers(): void {
        const f = this.frame, low = 1 - smooth(2200, 3600, f.rpm), high = smooth(3600, 5600, f.rpm);
        const top = smooth(.90, .985, this.ratio);
        f.weights[0] = Math.sqrt(low * (1 - top));
        f.weights[1] = Math.sqrt(Math.max(0, 1 - low - high) * (1 - top));
        f.weights[2] = Math.sqrt(high * (1 - top));
        f.weights[3] = Math.sqrt(top);
        for (let i = 0; i < 4; i++)
            f.rates[i] = limit(f.rpm / referenceRpm[i], .3, 2.8);
    }
}
