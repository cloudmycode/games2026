import { AudioClip, AudioSource, Node, resources } from 'cc';
import { AudioProfile, menuMusicId, MusicId, musicLevel } from './SoundCatalog';
import { MusicShuffle } from './MusicShuffle';

export type MusicScene = 'menu' | 'race' | 'silent';
interface MusicSlot { source: AudioSource; id: MusicId | null; started: boolean; gain: number; }

/** Two fading sources, at most two owned/loading clips, independent from short effects. */
export class RaceMusic {
    private readonly root = new Node('Race Music');
    private readonly slots: MusicSlot[] = [];
    private readonly clips = new Map<MusicId, AudioClip>();
    private readonly pending = new Set<MusicId>();
    private readonly retryAt = new Map<MusicId, number>();
    private readonly shuffle = new MusicShuffle();
    private raceTrack: MusicId | null = null;
    private wanted: MusicId = menuMusicId;
    private scene: MusicScene = 'menu';
    private phase = 'ready';
    private unlocked = false;
    private suspended = false;
    private disposed = false;
    private silent = true;
    private clock = 0;
    private duckRemaining = 0;
    private duckAmount = 1;
    private duckGain = 1;

    constructor(parent: Node) {
        parent.addChild(this.root);
        for (let i = 0; i < 2; i++) {
            const node = new Node('Music ' + i); this.root.addChild(node);
            const source = node.addComponent(AudioSource);
            source.playOnAwake = false; source.volume = 0;
            const slot: MusicSlot = { source, id: null, started: false, gain: 0 };
            this.slots.push(slot);
            node.on('ended', () => {
                slot.started = false;
                if (!this.disposed && slot.id === this.wanted && slot.id !== menuMusicId
                    && this.scene === 'race' && this.phase !== 'paused') this.beginRace();
            });
        }
        this.load(menuMusicId);
        this.load(this.shuffle.peek());
    }

    unlock(): void { this.unlocked = true; this.suspended = false; }
    beginRace(): void { this.raceTrack = this.shuffle.take(); }

    duck(seconds: number, amount: number): void {
        this.duckAmount = this.duckRemaining > 0 ? Math.min(this.duckAmount, amount) : amount;
        this.duckRemaining = Math.max(this.duckRemaining, seconds);
    }

    update(dt: number, scene: MusicScene, phase: string, countdown: number, raceTime: number, profile: AudioProfile, muted: boolean): void {
        dt = Math.max(0, Math.min(dt, .1)); this.clock += dt;
        this.scene = scene; this.phase = phase;
        const racing = scene === 'race' && phase !== 'ready';
        if (racing && !this.raceTrack) this.beginRace();
        this.wanted = racing ? this.raceTrack! : menuMusicId;
        this.silent = muted || !this.unlocked || this.suspended || scene === 'silent' || phase === 'paused' || musicLevel(profile) === 0;
        this.duckRemaining = Math.max(0, this.duckRemaining - dt);
        if (this.duckRemaining === 0) this.duckAmount = 1;
        this.duckGain += (this.duckAmount - this.duckGain) * (1 - Math.exp(-dt * (this.duckAmount < this.duckGain ? 25 : 3)));
        if (this.silent) { this.pause(); return; }

        // Release obsolete prefetches first, then prioritize the currently requested song.
        this.clean(false);
        this.load(this.wanted);
        if (!this.slots.some(slot => slot.id === this.wanted)) {
            const clip = this.clips.get(this.wanted), empty = this.slots.find(slot => slot.id === null);
            if (clip && empty) {
                empty.id = this.wanted; empty.gain = 0; empty.started = false;
                empty.source.clip = clip; empty.source.loop = this.wanted === menuMusicId; empty.source.volume = 0;
            }
        }

        let envelope = !racing ? .9 : phase === 'finished' || phase === 'wrecked' ? .45 : .85;
        if (racing && phase === 'countdown') envelope *= Math.max(0, Math.min(.7, (3 - countdown) / 3 * .7));
        if (racing && phase === 'racing' && raceTime < .65) envelope *= .7;
        const target = musicLevel(profile) * envelope * this.duckGain;
        for (const slot of this.slots) {
            if (!slot.id) continue;
            const wanted = slot.id === this.wanted;
            slot.gain += ((wanted ? target : 0) - slot.gain) * (1 - Math.exp(-dt * (wanted ? 3 : 7)));
            slot.source.volume = slot.gain;
            if (!wanted && slot.gain < .0005) { this.clear(slot); continue; }
            if (!slot.started && wanted && slot.gain > .0001) { slot.started = true; slot.source.play(); }
        }
        this.clean(true);
        // Once the menu-to-race crossfade is complete, prepare the next race song.
        this.load(this.shuffle.peek());
    }

    suspend(): void { this.suspended = true; this.pause(); }
    mute(): void { this.pause(); }

    destroy(): void {
        this.disposed = true; this.pause();
        for (const slot of this.slots) this.clear(slot);
        for (const clip of this.clips.values()) clip.decRef();
        this.clips.clear(); this.root.destroy();
    }

    private pause(): void {
        for (const slot of this.slots) {
            slot.source.volume = 0; slot.gain = 0;
            if (slot.started || slot.source.playing) slot.source.pause();
            slot.started = false;
        }
    }

    private clear(slot: MusicSlot): void {
        slot.source.stop(); slot.source.clip = null; slot.source.volume = 0;
        slot.id = null; slot.started = false; slot.gain = 0;
    }

    private clean(prefetch: boolean): void {
        const keep = new Set<MusicId>([this.wanted]);
        for (const slot of this.slots) if (slot.id) keep.add(slot.id);
        // Preserve an already loaded next song, but never retain an obsolete race selection.
        const next = this.shuffle.peek();
        if (prefetch || this.clips.has(next)) keep.add(next);
        for (const [id, clip] of this.clips) if (!keep.has(id)) { this.clips.delete(id); clip.decRef(); }
    }

    private load(id: MusicId): void {
        if (this.disposed || this.clips.has(id) || this.pending.has(id) || (this.retryAt.get(id) ?? 0) > this.clock
            || this.clips.size + this.pending.size >= 2) return;
        this.pending.add(id);
        resources.load('music/' + id, AudioClip, (error, clip) => {
            this.pending.delete(id);
            if (error || !clip) { this.retryAt.set(id, this.clock + 20); return; }
            clip.addRef();
            if (this.disposed) { clip.decRef(); return; }
            this.clips.set(id, clip);
        });
    }
}
