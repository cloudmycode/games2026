import { MusicId, raceMusicIds } from './SoundCatalog';

/** A shuffled bag: hear all four race songs before another cycle, with no boundary repeat. */
export class MusicShuffle {
    private queue: MusicId[] = [];
    private last: MusicId | null = null;
    constructor(private readonly random: () => number = Math.random) {}

    peek(): MusicId {
        if (!this.queue.length) {
            this.queue = [...raceMusicIds];
            for (let i = this.queue.length - 1; i > 0; i--) {
                const j = Math.min(i, Math.max(0, Math.floor(this.random() * (i + 1))));
                [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
            }
            if (this.queue[0] === this.last) [this.queue[0], this.queue[1]] = [this.queue[1], this.queue[0]];
        }
        return this.queue[0];
    }

    take(): MusicId { const next = this.peek(); this.queue.shift(); this.last = next; return next; }
}
