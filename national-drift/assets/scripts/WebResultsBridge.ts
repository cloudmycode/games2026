import { HomeMesh } from './WebHomeBridge';
import { androidPresentation, AndroidResultsPresentation } from './AndroidPresentation';
import type { ResultPhase } from './RaceResultFlow';
export type { ResultPhase } from './RaceResultFlow';

export interface ResultState {
    key: string; phase: ResultPhase; elapsed: number; chinese: boolean; resumed: boolean;
    track: { id: string; name: string; laps: number; points: number[][]; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } };
    place: number; won: boolean; wrecked: boolean; time: number; bestTime: number; newBest: boolean; newTrophy: boolean;
    balance: number | null; reward: { finish: number; placing: number; challenge: number; achievements: number; milestones?: number; total: number } | null;
    careerComplete?: boolean; tasksComplete?: boolean; completedTasks?: number; totalTasks?: number;
    error: string; nextTrack: string | null;
    rows: { id: number; name: string; player: boolean; finished: boolean; destroyed: boolean; time: number }[];
    unlock: { id: string; kind: 'track' | 'car' | 'gear'; title: string; name: string; detail: string; footer: string; slot?: string; variant?: number; track?: ResultState['track'] } | null;
    unlockCount: number;
}
export interface ResultModels { trophy: HomeMesh; cars: Record<string, HomeMesh>; }
export interface ResultsHost { state(): ResultState; models(): ResultModels; command(action: string): void; }
interface BrowserResults {
    connect(host: ResultsHost): void; sync(): void; hide(): void; destroy(): void; readonly active: boolean;
}

/** Presentation only: the Cocos session and progression own results, coins, and unlock acknowledgement. */
export class WebResultsBridge {
    private ui: BrowserResults | undefined;
    constructor(host: ResultsHost) {
        this.ui = androidPresentation ? new AndroidResultsPresentation(androidPresentation) : typeof window === 'undefined' ? undefined
            : (window as unknown as { DriftRaceResults?: BrowserResults }).DriftRaceResults;
        this.ui?.connect(host);
    }
    get supported(): boolean { return !!this.ui; }
    get active(): boolean { return this.ui?.active ?? false; }
    sync(): void { this.ui?.sync(); }
    hide(): void { this.ui?.hide(); }
    destroy(): void { this.ui?.destroy(); this.ui = undefined; }
}
