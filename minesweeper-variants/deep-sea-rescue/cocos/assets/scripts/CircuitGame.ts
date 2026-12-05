import { LEVELS } from './Levels';
import type { HintText } from './GameText';

export type Phase = 'playing' | 'fault' | 'lit';
export type ScanResult = 'none' | 'safe' | 'fault' | 'lit';
export type Cell = {
    kind: 'brick' | 'wall' | 'source' | 'bulb';
    open: boolean;
    fault: boolean;
    marked: boolean;
    seeded: boolean;
    clue: number;
};
type Run = { level: number; layout?: string; opened?: number[]; flagged?: number[]; tripped?: number | null };
type Save = { level?: number; unlockedThrough?: number; stars?: Record<number, number>; completed?: number[]; run?: Run };
type Storage = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };
export type Guidance = { index: number; clue?: number; mark?: boolean; step?: number; text: HintText };

const SAVE_KEY = 'brickwork-progress-v1';
const STEPS = [
    { dx: 1, dy: 0, port: 2, opposite: 8 },
    { dx: 0, dy: -1, port: 1, opposite: 4 },
    { dx: -1, dy: 0, port: 8, opposite: 2 },
];

export class CircuitGame {
    readonly count = LEVELS.length;
    readonly stars = new Map<number, number>();
    level = 0;
    unlockedThrough = 0;
    width = 0;
    height = 0;
    source = 0;
    bulb = 0;
    cells: Cell[] = [];
    phase: Phase = 'playing';
    tripped: number | null = null;
    route: number[] = [];
    private layout = '';
    private nearby: number[][] = [];

    constructor(private readonly storage: Storage) {
        let saved: Save = {};
        try { saved = JSON.parse(storage.getItem(SAVE_KEY) ?? '{}') ?? {}; } catch { /* storage is optional */ }
        for (const level of Array.isArray(saved.completed) ? saved.completed : []) {
            if (this.validLevel(level)) this.stars.set(level, 1);
        }
        for (const [key, stars] of Object.entries(saved.stars ?? {})) {
            const level = Number(key);
            if (this.validLevel(level) && Number.isInteger(stars) && stars >= 1 && stars <= 3) this.stars.set(level, stars);
        }
        const active = this.validLevel(saved.level) ? saved.level : 0;
        const fromStars = Math.min(this.count - 1, Math.max(-1, ...Array.from(this.stars.keys())) + 1);
        this.unlockedThrough = Math.max(active, fromStars, this.validLevel(saved.unlockedThrough) ? saved.unlockedThrough : 0);
        this.load(active, saved.run);
    }

    validLevel(value: unknown): value is number {
        return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < this.count;
    }

    openLevel(level: number): void {
        if (!this.validLevel(level) || level > this.unlockedThrough) return;
        if (level !== this.level || this.phase !== 'playing') this.load(level);
    }

    restart(): void { this.load(this.level); }

    resume(): void {
        if (this.phase === 'lit') this.next();
        if (this.phase === 'fault') this.restart();
    }

    next(): void {
        if (this.phase === 'lit') this.load((this.level + 1) % this.count);
    }

    scan(index: number): ScanResult {
        const cell = this.cells[index];
        if (this.phase !== 'playing' || cell?.kind !== 'brick' || cell.open || cell.marked) return 'none';
        const tutorial = this.tutorial();
        if (tutorial && (tutorial.mark || index !== tutorial.index)) return 'none';
        cell.open = true;
        if (cell.fault) {
            this.tripped = index;
            this.phase = 'fault';
            this.save();
            return 'fault';
        }

        const queue = new Set([index]);
        for (const current of queue) {
            if (this.cells[current].clue) continue;
            for (const next of this.nearby[current]) {
                const tile = this.cells[next];
                if (tile.kind !== 'brick' || tile.fault || tile.marked) continue;
                tile.open = true;
                queue.add(next);
            }
        }
        this.trace();
        if (this.route.length) this.win();
        this.save();
        return this.route.length ? 'lit' : 'safe';
    }

    flag(index: number): boolean {
        const cell = this.cells[index];
        if (this.phase !== 'playing' || cell?.kind !== 'brick' || cell.open) return false;
        const tutorial = this.tutorial();
        if (tutorial && !cell.marked && (!tutorial.mark || index !== tutorial.index)) return false;
        cell.marked = !cell.marked;
        this.save();
        return true;
    }

    undoFault(): boolean {
        if (this.phase !== 'fault' || this.tripped === null) return false;
        this.cells[this.tripped].open = false;
        this.tripped = null;
        this.phase = 'playing';
        this.save();
        return true;
    }

    score() {
        const bricks = this.cells.filter(cell => cell.kind === 'brick' && !cell.fault && !cell.seeded);
        const opened = bricks.filter(cell => cell.open).length;
        const faults = this.cells.filter(cell => cell.fault);
        const found = faults.filter(cell => cell.open || cell.marked || opened === bricks.length).length;
        const wrong = bricks.filter(cell => cell.marked).length;
        const stars = found === faults.length && !wrong ? 3 : opened >= Math.ceil(bricks.length * .7) ? 2 : 1;
        return { opened, safeTotal: bricks.length, found, faultTotal: faults.length, stars, wrong };
    }

    tutorial(): Guidance | null {
        return this.level === 0 ? this.guidance() : null;
    }

    guidance(): Guidance | null {
        if (this.phase !== 'playing') return null;
        if (this.level === 0) {
            if (!this.cells[20].open) return { index: 20, clue: 26, step: 1, text: 'firstClue' };
            if (!this.cells[14].marked) return { index: 14, clue: 19, step: 2, mark: true, text: 'firstFlag' };
            return { index: 7, clue: 13, step: 3, text: 'firstFinish' };
        }
        if (this.level === 1) {
            if (!this.cells[27].open) return { index: 27, text: 'secondClue' };
            if (!this.cells[20].marked) return { index: 20, mark: true, text: 'secondFlag' };
            if (!this.cells[14].open) return { index: 14, text: 'secondOpen' };
            if (!this.cells[8].marked) return { index: 8, mark: true, text: 'secondFlagAgain' };
            return { index: this.cells[13].open ? 7 : 13, text: 'secondFinish' };
        }
        if (this.level === 2) return this.cells[28].open
            ? { index: 9, text: 'thirdFinish' }
            : { index: 28, text: 'thirdClue' };
        return null;
    }

    neighbor(index: number, dx: number, dy: number): number {
        const x = index % this.width + dx;
        const y = Math.floor(index / this.width) + dy;
        return x < 0 || x >= this.width || y < 0 || y >= this.height ? -1 : y * this.width + x;
    }

    private load(level: number, saved?: Run): void {
        const catalog = LEVELS[level];
        const previous = catalog.previousLayout?.join('');
        const legacy = saved?.level === level && previous && (saved.opened?.length || saved.flagged?.length || Number.isInteger(saved.tripped))
            && (!saved.layout || saved.layout === previous);
        const rows = legacy ? catalog.previousLayout! : catalog.layout;
        this.level = level;
        this.width = rows[0].length;
        this.height = rows.length;
        this.layout = rows.join('');
        this.cells = Array.from(this.layout, token => ({
            kind: token === '#' ? 'wall' : token === 'S' ? 'source' : token === 'B' ? 'bulb' : 'brick',
            open: 'oXSB'.includes(token), marked: false, fault: 'VX'.includes(token), seeded: token === 'o', clue: 0,
        }));
        this.source = this.layout.indexOf('S');
        this.bulb = this.layout.indexOf('B');
        this.phase = 'playing';
        this.tripped = null;
        this.nearby = this.cells.map((_, index) => {
            const adjacent = [];
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (dx || dy) {
                    const next = this.neighbor(index, dx, dy);
                    if (next >= 0) adjacent.push(next);
                }
            }
            return adjacent;
        });
        this.cells.forEach((cell, index) => { cell.clue = this.nearby[index].filter(next => this.cells[next].fault).length; });
        if (saved?.level === level && (!saved.layout || saved.layout === this.layout)) this.restore(saved);
        this.trace();
        if (this.route.length && this.phase === 'playing') this.win();
        this.save();
    }

    private restore(saved: Run): void {
        for (const index of Array.isArray(saved.opened) ? saved.opened : []) {
            if (this.layout[index] === '.') this.cells[index].open = true;
        }
        for (const index of Array.isArray(saved.flagged) ? saved.flagged : []) {
            if (this.cells[index]?.kind === 'brick' && !this.cells[index].open) this.cells[index].marked = true;
        }
        if (typeof saved.tripped === 'number' && this.layout[saved.tripped] === 'V') {
            this.tripped = saved.tripped;
            this.cells[saved.tripped].open = true;
            this.cells[saved.tripped].marked = false;
            this.phase = 'fault';
        }
    }

    private ports(cell: Cell): number {
        if (!cell.open || cell.fault || cell.kind === 'wall') return 0;
        if (cell.kind === 'source') return 11;
        if (cell.kind === 'bulb') return 14;
        return 15;
    }

    private trace(): void {
        const queue = [this.source];
        const previous = new Map<number, number | null>([[this.source, null]]);
        for (const index of queue) {
            if (index === this.bulb) break;
            const ports = this.ports(this.cells[index]);
            for (const step of STEPS) {
                if (!(ports & step.port)) continue;
                const next = this.neighbor(index, step.dx, step.dy);
                if (next < 0 || previous.has(next) || !(this.ports(this.cells[next]) & step.opposite)) continue;
                previous.set(next, index);
                queue.push(next);
            }
        }
        const route: number[] = [];
        if (previous.has(this.bulb)) {
            for (let index: number | null = this.bulb; index !== null; index = previous.get(index) ?? null) route.push(index);
        }
        this.route = route.reverse();
    }

    private win(): void {
        this.phase = 'lit';
        this.stars.set(this.level, Math.max(this.stars.get(this.level) ?? 0, this.score().stars));
        this.unlockedThrough = Math.max(this.unlockedThrough, Math.min(this.level + 1, this.count - 1));
    }

    private save(): void {
        const opened = [], flagged = [];
        for (const [index, cell] of this.cells.entries()) {
            if (cell.kind !== 'brick') continue;
            if (cell.open && !cell.fault && !cell.seeded) opened.push(index);
            if (cell.marked) flagged.push(index);
        }
        try {
            this.storage.setItem(SAVE_KEY, JSON.stringify({
                level: this.level, unlockedThrough: this.unlockedThrough, stars: Object.fromEntries(this.stars),
                run: { level: this.level, layout: this.layout, opened, flagged, tripped: this.tripped },
            }));
        } catch { /* Storage can be unavailable in tool previews. */ }
    }
}
