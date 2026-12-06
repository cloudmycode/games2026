import { AudioClip, AudioSource, Game, Node, game, resources, sys } from 'cc';

type Sound = 'tap' | 'car' | 'arrival' | 'departure' | 'coins' | 'victory';
type Preference = { music: boolean; effects: boolean; musicVolume: number; effectsVolume: number };
type Duck = { duration: number; level: number };
type Voice = { sources: AudioSource[]; lastPlayed: number; gain: number; gap: number; duck?: Duck };
const musicGain = 0.26;
export const audioPreferenceKey = 'tide-dock.audio.v1';

function volume(value: unknown, fallback = 1): number {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
}

export function readAudioPreference(raw: string | null): Preference {
    try {
        const value = JSON.parse(raw ?? '{}');
        return { music: value?.music !== false, effects: value?.effects !== false,
            musicVolume: volume(value?.musicVolume), effectsVolume: volume(value?.effectsVolume) };
    } catch {
        return { music: true, effects: true, musicVolume: 1, effectsVolume: 1 };
    }
}

/** Preloaded, bounded voices keep sound playback out of the car animation's allocation path. */
export class DockAudio {
    private readonly root = new Node('Harbor audio');
    private readonly music: AudioSource;
    private readonly voices = new Map<Sound, Voice>();
    private readonly suspended = new Set<string>();
    private readonly preference = readAudioPreference(sys.localStorage.getItem(audioPreferenceKey));
    private unlocked = !sys.isBrowser;
    private disposed = false;
    private musicRequested = false;
    private duckRemaining = 0;
    private duckLevel = 1;

    constructor(parent: Node) {
        parent.addChild(this.root);
        this.music = this.source();
        this.music.loop = true;
        this.music.volume = 0;
        resources.load('audio/HarborStroll', AudioClip, (error, clip) => {
            if (error || this.disposed) return;
            this.music.clip = clip;
            this.syncMusic();
        });
        const sounds: { name: Sound; asset: string; count: number; gain: number; gap: number; duck?: Duck }[] = [
            { name: 'tap', asset: 'Tap', count: 2, gain: 0.28, gap: 0.07 },
            { name: 'car', asset: 'CarBeep', count: 3, gain: 0.74, gap: 0.09,
                duck: { duration: 0.46, level: 0.75 } },
            { name: 'arrival', asset: 'ShipArrival', count: 2, gain: 0.50, gap: 0.18,
                duck: { duration: 1.70, level: 0.62 } },
            { name: 'departure', asset: 'ShipDeparture', count: 2, gain: 0.52, gap: 0.18,
                duck: { duration: 2.00, level: 0.62 } },
            { name: 'coins', asset: 'Coins', count: 2, gain: 0.38, gap: 0.16 },
            { name: 'victory', asset: 'Victory', count: 1, gain: 0.96, gap: 0.5,
                duck: { duration: 3.20, level: 0.18 } },
        ];
        for (const { name, asset, count, gain, gap, duck } of sounds) {
            resources.load(`audio/${asset}`, AudioClip, (error, clip) => {
                if (error || this.disposed) return;
                const sources = Array.from({ length: count }, () => {
                    const source = this.source();
                    source.volume = gain * this.preference.effectsVolume;
                    source.clip = clip;
                    return source;
                });
                this.voices.set(name, { sources, gain, gap, duck, lastPlayed: -Infinity });
            });
        }
        game.on(Game.EVENT_HIDE, this.hide, this);
        game.on(Game.EVENT_SHOW, this.show, this);
    }

    get musicEnabled(): boolean { return this.preference.music && this.musicVolume > 0; }
    get effectsEnabled(): boolean { return this.preference.effects && this.effectsVolume > 0; }
    get musicVolume(): number { return this.preference.musicVolume; }
    get effectsVolume(): number { return this.preference.effectsVolume; }

    /** Called directly in touch callbacks to satisfy mobile browser audio policies. */
    interact(): void {
        this.unlocked = true;
        this.syncMusic();
    }

    play(sound: Sound): void {
        if (this.disposed || !this.effectsEnabled || !this.unlocked || this.suspended.size) return;
        const voice = this.voices.get(sound);
        const now = Date.now() / 1000;
        if (!voice || now - voice.lastPlayed < voice.gap) return;
        const source = voice.sources.find(candidate => !candidate.playing);
        if (!source) return;
        voice.lastPlayed = now;
        source.play();
        if (voice.duck) {
            this.duckRemaining = Math.max(this.duckRemaining, voice.duck.duration);
            this.duckLevel = Math.min(this.duckLevel, voice.duck.level);
            this.music.volume = Math.min(this.music.volume, musicGain * this.musicVolume * this.duckLevel);
        }
    }

    toggleMusic(): void {
        this.preference.music = !this.musicEnabled;
        if (this.preference.music && this.musicVolume === 0) this.preference.musicVolume = 1;
        this.save();
        this.syncMusic();
    }

    toggleEffects(): void {
        this.preference.effects = !this.effectsEnabled;
        if (this.preference.effects && this.effectsVolume === 0) this.setEffectsVolume(1, false);
        this.save();
        if (!this.preference.effects) this.stopEffects();
    }

    setMusicVolume(value: number, commit = true): void {
        this.preference.musicVolume = volume(value, this.musicVolume);
        if (this.musicVolume > 0) this.preference.music = true;
        this.music.volume = Math.min(this.music.volume, musicGain * this.musicVolume * this.duckLevel);
        this.syncMusic();
        if (commit) this.save();
    }

    setEffectsVolume(value: number, commit = true): void {
        this.preference.effectsVolume = volume(value, this.effectsVolume);
        if (this.effectsVolume > 0) this.preference.effects = true;
        for (const voice of this.voices.values()) {
            for (const source of voice.sources) source.volume = voice.gain * this.effectsVolume;
        }
        if (!this.effectsEnabled) this.stopEffects();
        if (commit) this.save();
    }

    suspend(reason: string, paused: boolean): void {
        if (paused) this.suspended.add(reason);
        else this.suspended.delete(reason);
        if (paused) this.stopEffects();
        this.syncMusic();
    }

    update(dt: number): void {
        const step = Math.max(0, Math.min(dt, 0.1));
        this.duckRemaining = Math.max(0, this.duckRemaining - step);
        if (this.duckRemaining === 0) this.duckLevel = 1;
        if (!this.musicRequested) return;
        const target = musicGain * this.musicVolume * this.duckLevel;
        this.music.volume = Math.min(target, this.music.volume + step * 0.46);
    }

    destroy(): void {
        this.save();
        this.disposed = true;
        game.off(Game.EVENT_HIDE, this.hide, this);
        game.off(Game.EVENT_SHOW, this.show, this);
        this.music.stop();
        this.stopEffects();
        this.root.destroy();
    }

    private source(): AudioSource {
        const source = this.root.addComponent(AudioSource);
        source.playOnAwake = false;
        return source;
    }

    private syncMusic(): void {
        if (this.disposed) return;
        const shouldPlay = this.musicEnabled && this.unlocked && !this.suspended.size && !!this.music.clip;
        if (shouldPlay === this.musicRequested) return;
        this.musicRequested = shouldPlay;
        if (shouldPlay) {
            this.music.volume = 0;
            this.music.play();
        } else {
            this.music.volume = 0;
            this.music.pause();
        }
    }

    private stopEffects(): void {
        for (const voice of this.voices.values()) for (const source of voice.sources) source.stop();
        this.duckRemaining = 0;
        this.duckLevel = 1;
    }

    private hide(): void { this.save(); this.suspend('background', true); }
    private show(): void { this.suspend('background', false); }
    private save(): void { sys.localStorage.setItem(audioPreferenceKey, JSON.stringify(this.preference)); }
}
