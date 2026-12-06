import { AudioClip, AudioSource, Node, resources, sys } from 'cc';
import { DrivingSimulation } from './DrivingSimulation';
import { RaceSession } from './RaceSession';
import { EngineDriveModel, EngineLayer, engineLayers } from './EngineDriveModel';
import { BrowserEngineVoice } from './BrowserEngineVoice';
import { sniperBoltSoundDelay } from './GunBattle';
import { weaponPart } from './PartsCatalog';
import { RaceMusic, MusicScene } from './RaceMusic';
import { AudioProfile, audioProfileKey, defaultAudioProfile, parseAudioProfile, Sound, soundLevel, soundNames, soundResource } from './SoundCatalog';
const soundKey = 'national-drift/sound-muted-v1';
interface SoundStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export class RaceAudio {
    readonly ready: Promise<void>;
    private readonly root = new Node('Race Audio');
    private readonly flameSource: AudioSource;
    private readonly sources = new Map<Sound, AudioSource>();
    // Track requested loop playback as well as the player's state: mobile autoplay may leave play pending.
    private readonly requestedLoops = new Set<Sound>();
    private readonly engine = new BrowserEngineVoice(!sys.isNative, () => !this.muted);
    private readonly engineDrive = new EngineDriveModel();
    private readonly music: RaceMusic;
    private readonly paths = new Map<Sound, string>();
    private profile: AudioProfile = defaultAudioProfile();
    private profileRaw: string | null = null;
    private duck = 0;
    private impactCooldown = 0;
    private supplySequence = 0;
    private pickupNitroSequence = 0;
    private pickupAmmoSequence = 0;
    private pickupRepairSequence = 0;
    private readonly onStorage = (event: StorageEvent): void => { if (event.key === audioProfileKey) this.refreshProfile(); };
    private unlocked = false;
    private disposed = false;
    private lastHit: DrivingSimulation['lastHit'] = null;
    private countdown = -1;
    private shotSequence = 0;
    private sniperBoltSequence = 0;
    private nextShotSound = 0;
    private lastBlast = -1;
    private lastRace: RaceSession | null = null;
    private readonly wreckSounds = new Set<DrivingSimulation>();
    private wreckCooldown = 0;
    muted = false;

    constructor(parent: Node, private readonly storage: SoundStorage) {
        parent.addChild(this.root);
        this.music = new RaceMusic(this.root);
        try {
            this.muted = storage.getItem(soundKey) === 'true';
        } catch {
            this.muted = false;
        }
        this.refreshProfile();
        const pending: Promise<void>[] = [];
        for (const name of soundNames) {
            const node = new Node(name);
            this.root.addChild(node);
            const source = node.addComponent(AudioSource);
            source.playOnAwake = false;
            source.volume = 0;
            source.loop = name.startsWith('engine-') || name === 'tyres';
            this.sources.set(name, source);
            pending.push(this.loadSound(name));
        }
        const flameNode = new Node('Flame jet hiss'); this.root.addChild(flameNode); this.flameSource = flameNode.addComponent(AudioSource); this.flameSource.playOnAwake = false; this.flameSource.loop = true;
        this.ready = Promise.all(pending).then(() => { this.flameSource.clip = this.sources.get('nitro')!.clip; });
        if (typeof window !== 'undefined') window.addEventListener('storage', this.onStorage);
    }

    private refreshProfile(): void {
        try {
            const raw = this.storage.getItem(audioProfileKey); if (raw === this.profileRaw) return;
            this.profileRaw = raw; this.profile = parseAudioProfile(raw);
            for (const name of this.sources.keys()) this.loadSound(name);
        } catch { /* Use the quiet defaults when browser storage is unavailable. */ }
    }

    private loadSound(name: Sound): Promise<void> {
        const source = this.sources.get(name)!, path = soundResource(name, this.profile);
        if (this.paths.get(name) === path) return Promise.resolve();
        this.paths.set(name, path); this.requestedLoops.delete(name); source.stop(); source.volume = 0;
        return new Promise(resolve => resources.load('audio/' + path, AudioClip, (error, clip) => {
                if (this.paths.get(name) !== path || error || this.disposed) { resolve(); return; }
                source.clip = clip;
                // Decode before releasing the loading page, including the very first red-light beep.
                void Promise.all([source.getPCMData(0), source.getSampleRate()]).then(([pcm, rate]) => {
                        if (!name.startsWith('engine-') || !this.engine.supported || this.disposed || !pcm || this.paths.get(name) !== path) return;
                        const data = new Float32Array(pcm.length);
                        for (let i = 0; i < data.length; i++) data[i] = pcm.getData(i);
                        this.engine.addSample(name as EngineLayer, data, rate);
                    }).catch(() => { /* Native audio can prepare on first play when PCM access is unavailable. */ }).then(() => resolve());
            }));
    }

    unlock(): void {
        this.refreshProfile();
        this.unlocked = true;
        this.music.unlock();
        if (!this.muted) this.engine.unlock();
    }

    toggle(): void {
        this.muted = !this.muted;
        if (this.muted) { this.stop(); this.engine.suspend(); this.music.mute(); }
        else if (this.unlocked) { this.engine.unlock(); this.music.unlock(); }
        try {
            this.storage.setItem(soundKey, String(this.muted));
        } catch {
            // Keep the current session's sound setting usable without storage.
        }
    }

    play(name: 'nitro' | 'ammo-pickup' | 'repair-pickup' | 'impact' | 'award' | 'cue' | 'start-tick' | 'start-go' | 'victory' | 'purchase'): void {
        if (this.muted || !this.unlocked) return;
        const source = this.sources.get(name)!;
        if (!source.clip) return;
        source.stop();
        source.volume = soundLevel(name, this.profile);
        source.play();
        if (name === 'victory') this.music.duck(3.8, .18);
        else if (name === 'start-go') this.music.duck(.6, .55);
        else if (name === 'start-tick') this.music.duck(.22, .65);
        else this.music.duck(.25, .72);
    }

    beginRace(): void { this.music.beginRace(); }

    get volumes(): Pick<AudioProfile, 'master' | 'engine' | 'effects' | 'music'> {
        const { master, engine, effects, music } = this.profile;
        return { master, engine, effects, music };
    }

    setVolume(channel: 'master' | 'engine' | 'effects' | 'music', value: number): boolean {
        if (!Number.isFinite(value) || !['master', 'engine', 'effects', 'music'].includes(channel)) return false;
        const profile = { ...this.profile, choices: { ...this.profile.choices }, [channel]: Math.max(0, Math.min(1, value)) };
        try {
            const raw = JSON.stringify(profile); this.storage.setItem(audioProfileKey, raw);
            this.profileRaw = raw; this.profile = profile;
            return true;
        } catch { return false; }
    }

    update(dt: number, race: RaceSession, throttle: boolean, visible: boolean, brake = false, musicScene: MusicScene = 'race'): void {
        this.music.update(dt, musicScene, race.phase, race.countdown, race.player.time, this.profile, this.muted);
        const car = race.player;
        if (this.lastRace !== race || race.phase === 'ready' || race.phase === 'countdown') { this.wreckSounds.clear(); this.sniperBoltSequence = 0; }
        this.lastRace = race; this.wreckCooldown = Math.max(0, this.wreckCooldown - dt);
        let nearestWreck = Infinity;
        for (const racer of race.racers) if (racer.car.destroyed && !this.wreckSounds.has(racer.car)) {
            this.wreckSounds.add(racer.car);
            nearestWreck = Math.min(nearestWreck, Math.hypot(racer.car.x - car.x, racer.car.z - car.z));
        }
        if (nearestWreck < 24 && visible && !this.muted && this.unlocked && this.wreckCooldown === 0) {
            const sound = this.sources.get('vehicle-blast')!;
            if (sound.clip) { sound.stop(); sound.volume = soundLevel('vehicle-blast', this.profile) * Math.max(.15, 1 - nearestWreck / 27); sound.play(); this.music.duck(.45, .45); }
            this.wreckCooldown = .18;
        }
        const hit = car.lastHit !== this.lastHit && car.lastHit !== null && car.hitTime > .7;
        this.lastHit = car.lastHit;
        const count = race.phase === 'countdown' ? Math.ceil(race.countdown) : -1;
        if (race.phase === 'ready') { this.countdown = -1; this.shotSequence = 0; this.nextShotSound = 0; this.lastBlast = -1; this.supplySequence = 0; }
        if (visible && count >= 1) {
            if (count !== this.countdown) this.play('start-tick');
            this.countdown = count;
        } else if (visible && this.countdown > 0 && race.phase === 'racing') {
            this.play('start-go'); this.countdown = 0;
        }

        const finished = race.phase === 'finished';
        const running = visible && (race.phase === 'racing' || finished) && !car.destroyed && !this.muted && this.unlocked;
        if (!running) {
            this.stopLoops();
            if (race.phase !== 'paused') this.sniperBoltSequence = race.racers[0].gun.sequence;
            if (race.phase === 'ready' || race.phase === 'countdown' || car.destroyed) this.engineDrive.reset();
            return;
        }
        this.duck = Math.max(0, this.duck - dt); this.impactCooldown = Math.max(0, this.impactCooldown - dt);
        if (!finished) {
        if (race.supplies.playerNitroCollected > this.pickupNitroSequence) this.play('nitro');
        if (race.supplies.playerAmmoCollected > this.pickupAmmoSequence) this.play('ammo-pickup');
        if (race.supplies.playerRepairCollected > this.pickupRepairSequence) this.play('repair-pickup');
        this.pickupNitroSequence = race.supplies.playerNitroCollected;
        this.pickupAmmoSequence = race.supplies.playerAmmoCollected;
        this.pickupRepairSequence = race.supplies.playerRepairCollected;
        this.supplySequence = race.supplies.playerCollected;
        if (hit && this.impactCooldown === 0) { this.play('impact'); this.impactCooldown = .18; this.duck = .12; }
        const sequence = race.racers[0].gun.sequence;
        const gun = race.racers[0].gun;
        if (sequence < this.shotSequence || gun.family !== 'sniper') this.sniperBoltSequence = 0;
        if (gun.family === 'sniper' && sequence > this.sniperBoltSequence && gun.cooldown > 0
            && gun.cooldown <= weaponPart('sniper', gun.level).interval - sniperBoltSoundDelay) {
            this.sniperBoltSequence = sequence;
            const bolt = this.sources.get('sniper-bolt')!;
            if (bolt.clip) { bolt.stop(); bolt.volume = soundLevel('sniper-bolt', this.profile); bolt.play(); this.music.duck(.40, .45); }
        }
        this.nextShotSound -= dt;
        const flameActive = race.racers[0].gun.family === 'flame' && race.racers[0].gun.flash > 0;
        this.flameSource.volume = soundLevel('nitro', this.profile) * .40;
        if (flameActive && this.flameSource.clip && !this.flameSource.playing) this.flameSource.play();
        else if (!flameActive) this.flameSource.stop();
        if (sequence > this.shotSequence && this.nextShotSound <= 0 && race.racers[0].gun.family !== 'flame') {
            const family = race.racers[0].gun.family;
            const name: Sound = family === 'shotgun' ? 'shotgun' : family === 'grenade' || family === 'rocket' ? 'grenade-launch' : 'gunshot';
            const shot = this.sources.get(name)!;
            if (shot.clip) { shot.stop(); shot.volume = soundLevel(name, this.profile); shot.play(); this.duck = .16; this.music.duck(.16, .65); }
            this.nextShotSound = .075;
        }
        this.shotSequence = sequence;
        const blasts = race.weapons.explosions;
        if (blasts.length === 0) this.lastBlast = -1;
        else {
            const latest = blasts[blasts.length - 1];
            if (latest.sequence > this.lastBlast && Math.hypot(latest.x - car.x, latest.z - car.z) < 24) {
                const sound = this.sources.get('grenade-blast')!;
                if (sound.clip) { sound.stop(); sound.volume = soundLevel('grenade-blast', this.profile) * Math.max(.18, 1 - Math.hypot(latest.x - car.x, latest.z - car.z) / 27); sound.play(); this.music.duck(.3, .5); }
            }
            this.lastBlast = latest.sequence;
        }
        }
        const frame = this.engineDrive.step(dt, { speed: car.speed, topSpeed: car.vehicle.topSpeed + car.speedModifier,
            throttle: !finished && (throttle || car.reversing && brake), brake: !finished && brake && !car.reversing, boost: finished ? 0 : car.nitroPower });
        const engineLevel = soundLevel('engine-idle', this.profile) * (this.duck > 0 ? .78 : 1) * (finished ? .75 : 1);
        if (this.engine.active) {
            this.engine.update(frame, engineLevel, this.profile.choices.engine === 'warm');
            // Do not double the engine when the pitch-controlled browser voices become ready.
            for (const name of engineLayers) {
                this.stopLoop(name);
            }
        } else {
            this.engine.mute();
            engineLayers.forEach((name, i) => this.loop(name, frame.volume * frame.weights[i] * engineLevel, dt));
        }
        const friction = !finished && !car.reversing && car.speed > 2.5 ? car.drifting ? 1 : brake ? Math.min(.55, car.speed / 24) : 0 : 0;
        this.loop('tyres', soundLevel('tyres', this.profile) * friction, dt);
    }

    suspend(): void {
        this.unlocked = false;
        this.stop();
        this.engine.suspend();
        this.music.suspend();
    }

    destroy(): void {
        this.disposed = true;
        if (typeof window !== 'undefined') window.removeEventListener('storage', this.onStorage);
        this.stop();
        this.engine.destroy();
        this.music.destroy();
        this.root.destroy();
    }

    private loop(name: Sound, volume: number, dt: number): void {
        const source = this.sources.get(name)!;
        if (!source.clip) return;
        source.volume += (volume - source.volume) * (1 - Math.exp(-Math.min(dt, .1) * 10));
        if (volume === 0 && source.volume < .001) {
            this.stopLoop(name);
        } else if (!this.requestedLoops.has(name)) {
            this.requestedLoops.add(name);
            source.play();
        }
    }

    private stopLoop(name: Sound): void {
        const source = this.sources.get(name)!;
        const requested = this.requestedLoops.delete(name);
        // Repeated stop() calls queue behind a blocked play() in Cocos's asynchronous audio player.
        if (requested || source.playing || source.volume > 0) source.stop();
        source.volume = 0;
    }

    private stopLoops(): void {
        this.flameSource.stop();
        this.engine.mute();
        for (const [name, source] of this.sources) {
            if (!source.loop) continue;
            this.stopLoop(name);
        }
    }

    private stop(): void {
        this.engine.mute();
        for (const [name, source] of this.sources) {
            if (source.loop) this.stopLoop(name);
            else {
                if (source.playing || source.volume > 0) source.stop();
                source.volume = 0;
            }
        }
    }
}
