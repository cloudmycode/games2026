import { EngineFrame, EngineLayer, engineLayers } from './EngineDriveModel';

interface Sample { data: Float32Array; rate: number; }
interface Voice { source: AudioBufferSourceNode; gain: GainNode; }

/** Decoded engine samples, never a routed media element (including local preview playback). */
export class BrowserEngineVoice {
    private readonly samples = new Map<EngineLayer, Sample>();
    private readonly voices = new Map<EngineLayer, Voice>();
    private readonly Context: typeof AudioContext | null;
    private context: AudioContext | null = null;
    private filter: BiquadFilterNode | null = null;
    private master: GainNode | null = null;
    private failed = false;
    private disposed = false;
    private silent = true;

    private readonly onGesture = (): void => { if (this.canUnlock()) this.unlock(); };
    constructor(browser: boolean, private readonly canUnlock: () => boolean) {
        this.Context = browser && typeof window !== 'undefined'
            ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext || null : null;
        // Creator dispatches touch input during its frame; resume on the original browser gesture as well.
        if (this.Context) for (const event of ['touchend', 'mouseup', 'keydown']) window.addEventListener(event, this.onGesture, { capture: true, passive: true });
    }

    get supported(): boolean { return !!this.Context && !this.failed && !this.disposed; }
    get active(): boolean { return this.context?.state === 'running' && this.voices.size === engineLayers.length && !this.failed; }

    addSample(layer: EngineLayer, data: Float32Array, rate: number): void {
        if (!this.supported || !data.length || !Number.isFinite(rate) || rate <= 0) return;
        this.samples.set(layer, { data, rate }); this.createVoices();
    }

    // Called synchronously from the game's touch/key handler to satisfy mobile audio activation.
    unlock(): void {
        if (!this.supported) return;
        try {
            if (!this.context) {
                const context = this.context = new this.Context!({ latencyHint: 'interactive' });
                const highpass = context.createBiquadFilter(); highpass.type = 'highpass'; highpass.frequency.value = 40;
                this.filter = context.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 1500; this.filter.Q.value = .65;
                this.master = context.createGain(); this.master.gain.value = 0;
                const limiter = context.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.knee.value = 12;
                limiter.ratio.value = 3; limiter.attack.value = .004; limiter.release.value = .18;
                highpass.connect(this.filter); this.filter.connect(this.master); this.master.connect(limiter); limiter.connect(context.destination);
                // Keep the recorded carrier independent from private Cocos audio players.
                this.input = highpass;
                this.createVoices();
            }
            if (this.context.state !== 'running') {
                this.master!.gain.cancelScheduledValues(this.context.currentTime);
                this.master!.gain.setValueAtTime(0, this.context.currentTime); this.silent = true;
                void this.context.resume().catch(() => { /* The next user gesture can retry. */ });
            }
        } catch {
            this.failed = true; this.mute();
        }
    }

    private input: AudioNode | null = null;
    private createVoices(): void {
        const context = this.context;
        if (!context || !this.input || this.samples.size !== engineLayers.length || this.voices.size || this.disposed) return;
        const when = context.currentTime + .02;
        for (const layer of engineLayers) {
            const sample = this.samples.get(layer)!, buffer = context.createBuffer(1, sample.data.length, sample.rate);
            buffer.getChannelData(0).set(sample.data);
            const source = context.createBufferSource(), gain = context.createGain();
            source.buffer = buffer; source.loop = true; source.playbackRate.value = .5; gain.gain.value = 0;
            source.connect(gain); gain.connect(this.input); source.start(when);
            this.voices.set(layer, { source, gain });
        }
    }

    update(frame: EngineFrame, level = 1, warm = false): void {
        if (!this.active) { this.mute(); return; }
        const now = this.context!.currentTime;
        this.silent = false;
        engineLayers.forEach((layer, i) => {
            const voice = this.voices.get(layer)!;
            voice.source.playbackRate.setTargetAtTime(frame.rates[i], now, .055);
            // Original B timbres during acceleration; only the short top-speed recording at full speed.
            voice.gain.gain.setTargetAtTime(frame.weights[i], now, .10);
        });
        this.master!.gain.setTargetAtTime(frame.volume * level, now, .10);
        this.filter!.frequency.setTargetAtTime(Math.min(warm ? 3800 : 5200, frame.cutoff), now, .12);
    }

    mute(): void {
        if (!this.master || !this.context || this.silent) return;
        this.master.gain.cancelScheduledValues(this.context.currentTime);
        this.master.gain.setTargetAtTime(0, this.context.currentTime, .018); this.silent = true;
    }

    suspend(): void {
        this.mute();
        if (this.context?.state === 'running') void this.context.suspend().catch(() => {});
    }

    destroy(): void {
        this.mute(); this.disposed = true;
        if (this.Context) for (const event of ['touchend', 'mouseup', 'keydown']) window.removeEventListener(event, this.onGesture, true);
        for (const voice of this.voices.values()) { voice.source.stop(); voice.source.disconnect(); voice.gain.disconnect(); }
        this.voices.clear(); this.samples.clear();
        if (this.context) void this.context.close().catch(() => {});
        this.context = null;
    }
}
