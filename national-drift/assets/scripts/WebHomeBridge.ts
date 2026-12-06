import { VehicleId } from './VehicleCatalog';
import { androidPresentation, AndroidHomePresentation } from './AndroidPresentation';

export type HomePage = 'home' | 'garage' | 'options' | 'equipment';
export type VolumeChannel = 'master' | 'engine' | 'effects' | 'music';
export interface HomeCar {
    id: VehicleId; name: string; grade: string; requiredWins: number; podiumWins: number; category: string; price: number; owned: boolean; unlocked: boolean; isNew: boolean;
    metrics: { speed: number; acceleration: number; grip: number; health: number; damage: number; nitro: number };
}
export interface HomeState {
    chinese: boolean; balance: number | null; selected: VehicleId; preview: VehicleId; cars: HomeCar[];
    volumes: Record<VolumeChannel, number>; muted: boolean; notice: string; newEquipment: boolean;
    equipment: { slot: string; index: number; carName: string; items: { id: string; name: string; description: string; shortName?: string; nameEn?: string; descriptionEn?: string; variant: number;
        level: number; maxLevel: number; unlocked: boolean; qualified: boolean; equipped: boolean; price: number; upgrade: number; condition: string }[];
        base: Record<string, number>; preview: Record<string, number>; next: Record<string, number>;
        metrics: { scale: string; name: string; value: number; next: number; unit: string; digits: number; quality: number; nextQuality: number }[] };
}
export interface HomeMesh { positions: number[]; colors: number[]; indices: number[]; normals?: number[]; uvs?: number[]; texture?: string; source?: string; surface?: 'weapon-metal'; }
export interface HomeModels { cars: Record<string, HomeMesh>; attachments: Record<string, HomeMesh[]>; }
export interface HomeHost {
    state(): HomeState;
    models(): HomeModels;
    command(action: string, value?: string, amount?: number): void;
    unlockAudio(): void;
}
interface BrowserHome {
    readonly ready: Promise<unknown>;
    connect(host: HomeHost): void;
    open(page: HomePage): void;
    transition?(commit: () => void, complete?: () => void): boolean;
    hide(): void;
    sync(): void;
    updateModels(models: HomeModels): void;
    readonly active: boolean;
    readonly page: HomePage;
    destroy(): void;
}

/** Browser presentation over the Cocos game, with all mutations owned by RacePrototype. */
export class WebHomeBridge {
    private ui: BrowserHome | undefined;
    constructor(host: HomeHost) {
        this.ui = androidPresentation ? new AndroidHomePresentation(androidPresentation) : typeof window === 'undefined' ? undefined
            : (window as unknown as { DriftFrontEnd?: BrowserHome }).DriftFrontEnd;
        this.ui?.connect(host);
    }
    get supported(): boolean { return !!this.ui; }
    get active(): boolean { return this.ui?.active ?? false; }
    get page(): HomePage | undefined { return this.ui?.page; }
    get ready(): Promise<unknown> { return this.ui?.ready ?? Promise.resolve(); }
    open(page: HomePage): void { this.ui?.open(page); }
    transition(commit: () => void, complete?: () => void): boolean { return this.ui?.transition?.(commit, complete) ?? false; }
    hide(): void { this.ui?.hide(); }
    sync(): void { this.ui?.sync(); }
    updateModels(models: HomeModels): void { this.ui?.updateModels(models); }
    destroy(): void { this.ui?.destroy(); this.ui = undefined; }
}
