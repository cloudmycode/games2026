export type ResultPhase = 'result' | 'reward' | 'unlock' | 'complete';

/** Visible result time is independent of simulation time, and stops with the game. */
export class RaceResultFlow {
    active = false;
    elapsed = 0;
    phase: ResultPhase = 'result';
    serial = 0;
    resumed = false;
    open(resumed = false): void {
        this.active = true; this.elapsed = 0; this.phase = resumed ? 'unlock' : 'result';
        this.resumed = resumed; this.serial++;
    }
    update(dt: number): void {
        if (!this.active || this.phase !== 'result') return;
        this.elapsed += Math.min(.1, Math.max(0, dt));
        if (this.elapsed >= 4) this.phase = 'reward';
    }
    close(): void { this.active = false; this.elapsed = 0; this.resumed = false; }
}
