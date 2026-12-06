import { DrivingSimulation } from './DrivingSimulation';

export type TutorialStage = 'welcome' | 'drive' | 'brake' | 'nitro' | 'fire' | 'complete' | null;
export type ControlMode = 'keyboard' | 'touch';

interface TutorialStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

const tutorialKey = 'national-drift/driving-tutorial-v1';

export class DrivingTutorial {
    stage: TutorialStage = null;
    private progress = 0;
    private seen = false;

    constructor(private readonly storage: TutorialStorage, suggest: boolean) {
        try {
            this.seen = storage.getItem(tutorialKey) === 'seen';
            if (suggest && !this.seen) this.stage = 'welcome';
        } catch {
            if (suggest) this.stage = 'welcome';
        }
    }

    offer(): boolean {
        if (this.seen) return false;
        this.stage = 'welcome'; this.progress = 0;
        return true;
    }

    start(): void {
        this.stage = 'drive';
        this.progress = 0;
        // An interrupted first practice must be offered again after a reload.
        try { if (!this.seen) this.storage.setItem(tutorialKey, 'started'); } catch { /* Session practice remains available. */ }
    }

    dismiss(): void {
        this.stage = null;
        this.progress = 0;
        this.remember();
    }

    step(dt: number, car: DrivingSimulation, throttle: boolean, steering: boolean, fired = false): boolean {
        switch (this.stage) {
        case 'drive':
            if (throttle && steering && car.speed > 2) this.progress += dt;
            if (this.progress < .65) return false;
            this.stage = 'brake';
            this.progress = 0;
            return true;
        case 'brake':
            if (car.drifting) this.progress += dt;
            if (this.progress < .25 || car.energy < 4) return false;
            car.energy = 100;
            this.stage = 'nitro';
            return true;
        case 'nitro':
            if (car.boost <= 0) return false;
            this.stage = 'fire';
            this.progress = 0;
            return true;
        case 'fire':
            if (!fired) return false;
            this.progress += dt;
            if (this.progress < .35) return false;
            this.stage = 'complete';
            this.remember();
            return true;
        default:
            return false;
        }
    }

    private remember(): void {
        this.seen = true;
        try {
            this.storage.setItem(tutorialKey, 'seen');
        } catch {
            // The current session can finish training even when preferences cannot be saved.
        }
    }
}
