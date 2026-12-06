export type Cargo = 'coral' | 'mint' | 'blue' | 'gold';
export type Order = readonly [Cargo, number];
export type DockTool = 'recall' | 'shuffle';

export interface Shift {
    readonly name: string;
    readonly nameEn: string;
    readonly capacity: number;
    readonly lanes: readonly [readonly Cargo[], readonly Cargo[], readonly Cargo[]];
    readonly orders: readonly [readonly Order[], readonly Order[]];
    // One-based dispatch rounds for A and B. Null means the berth is always open.
    readonly tideWindows?: readonly [readonly number[] | null, readonly number[] | null];
}

export interface Crate {
    id: number;
    kind: Cargo;
}

export interface DockState {
    waiting: Cargo[][];
    ring: Crate[];
    berths: { index: number; loaded: number }[];
    dispatched: number;
    shipped: number;
    peak: number;
    toolUses: Record<DockTool, number>;
}

export interface Transfer {
    crate: Crate;
    berth: number;
}

export function begin(shift: Shift): DockState {
    return {
        waiting: shift.lanes.map(lane => [...lane]),
        ring: [],
        berths: [{ index: 0, loaded: 0 }, { index: 0, loaded: 0 }],
        dispatched: 0,
        shipped: 0,
        peak: 0,
        toolUses: { recall: 0, shuffle: 0 },
    };
}

export function copy(state: DockState): DockState {
    return {
        ...state,
        waiting: state.waiting.map(lane => [...lane]),
        ring: [...state.ring],
        berths: state.berths.map(berth => ({ ...berth })),
        toolUses: { ...state.toolUses },
    };
}

export function send(shift: Shift, state: DockState, lane: number): Crate | undefined {
    if (state.ring.length >= shift.capacity) return;
    const kind = state.waiting[lane]?.shift();
    if (!kind) return;
    const crate = { id: ++state.dispatched, kind };
    state.ring.push(crate);
    state.peak = Math.max(state.peak, state.ring.length);
    return crate;
}

export function toolCost(state: DockState, tool: DockTool): number {
    const uses = state.toolUses[tool];
    if (!uses) return 0;
    return (tool === 'recall' ? 100 : 80) + (uses - 1) * 50;
}

export function recallCars(state: DockState): number {
    if (!state.ring.length) return 0;
    for (const crate of state.ring) {
        const shortest = state.waiting.reduce((left, right) => left.length <= right.length ? left : right);
        shortest.push(crate.kind);
    }
    const count = state.ring.length;
    state.ring = [];
    // Return their dispatch rounds so the fixed tide schedule still has room for every car.
    state.dispatched -= count;
    state.toolUses.recall++;
    return count;
}

export function canShuffle(state: DockState): boolean {
    const first = state.waiting.find(lane => lane.length)?.[0];
    return state.waiting.some(lane => lane.some(kind => kind !== first));
}

export function shuffleWaiting(state: DockState, random = Math.random): boolean {
    if (!canShuffle(state)) return false;
    const cars = ([] as Cargo[]).concat(...state.waiting);
    for (let i = cars.length - 1; i > 0; i--) {
        const swap = Math.floor(random() * (i + 1));
        [cars[i], cars[swap]] = [cars[swap], cars[i]];
    }
    let offset = 0;
    const frontChanged = state.waiting.some(lane => {
        const start = offset;
        offset += lane.length;
        return lane.length > 0 && cars[start] !== lane[0];
    });
    if (!frontChanged) {
        const swap = cars.findIndex(kind => kind !== cars[0]);
        [cars[0], cars[swap]] = [cars[swap], cars[0]];
    }
    offset = 0;
    state.waiting = state.waiting.map(lane => {
        const start = offset;
        offset += lane.length;
        return cars.slice(start, offset);
    });
    state.toolUses.shuffle++;
    return true;
}

function* matchingTransfers(shift: Shift, state: DockState): IterableIterator<Transfer> {
    for (const crate of state.ring) {
        for (const [berth, status] of state.berths.entries()) {
            if (shift.orders[berth][status.index]?.[0] !== crate.kind || !isBerthOpen(shift, berth, state.dispatched)) continue;
            yield { crate, berth };
        }
    }
}

export function nextTransfer(shift: Shift, state: DockState): Transfer | undefined {
    for (const transfer of matchingTransfers(shift, state)) return transfer;
}

function settle(shift: Shift, state: DockState): DockState {
    let transfer: Transfer | undefined;
    while ((transfer = nextTransfer(shift, state))) load(shift, state, transfer);
    return state;
}

// Independent deliveries can change order. Keep the same result when both ships can take a color.
export function compatibleTransfers(shift: Shift, state: DockState): Transfer[] {
    const matches = Array.from(matchingTransfers(shift, state));
    if (matches.length < 2) return matches;
    const expected = settle(shift, copy(state));
    return matches.filter((transfer, i) => {
        if (i === 0) return true;
        const candidate = copy(state);
        load(shift, candidate, transfer);
        settle(shift, candidate);
        return candidate.ring.length === expected.ring.length &&
            candidate.ring.every((crate, index) => crate.id === expected.ring[index].id) &&
            candidate.berths.every((berth, index) =>
                berth.index === expected.berths[index].index && berth.loaded === expected.berths[index].loaded);
    });
}

export function isBerthOpen(shift: Shift, berth: number, round: number): boolean {
    const windows = shift.tideWindows?.[berth];
    return !windows || windows.includes(round);
}

export function load(shift: Shift, state: DockState, transfer: Transfer): boolean {
    state.ring = state.ring.filter(crate => crate.id !== transfer.crate.id);
    const berth = state.berths[transfer.berth];
    const order = shift.orders[transfer.berth][berth.index];
    berth.loaded++;
    state.shipped++;
    if (berth.loaded < order[1]) return false;
    berth.index++;
    berth.loaded = 0;
    return true;
}

export function cargoCount(shift: Shift): number {
    return shift.lanes.reduce((sum, lane) => sum + lane.length, 0);
}

export function outcome(shift: Shift, state: DockState): 'playing' | 'cleared' | 'blocked' {
    if (state.shipped === cargoCount(shift)) return 'cleared';
    if (nextTransfer(shift, state)) return 'playing';
    if (state.ring.length >= shift.capacity || state.dispatched === cargoCount(shift)) return 'blocked';
    return 'playing';
}
