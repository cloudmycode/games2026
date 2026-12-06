import { native, sys } from 'cc';
import type { HomeHost, HomeModels, HomePage } from './WebHomeBridge';
import type { ResultsHost } from './WebResultsBridge';

const uiEvent = 'national-drift:ui';

/** The Android WebView shares the approved presentation; Cocos retains all game state. */
export class AndroidPresentation {
    home?: AndroidHomePresentation;
    results?: AndroidResultsPresentation;
    private listening = false;
    private loaded = false;
    private resolveReady!: () => void;
    readonly ready = new Promise<void>(resolve => { this.resolveReady = resolve; });
    private readonly transitions = new Map<number, { commit: () => void; complete?: () => void }>();
    private serial = 0;
    private readonly onEvent = (data: string): void => {
        const message = JSON.parse(data);
        if (message.type === 'ready') { this.loaded = true; this.resolveReady(); }
        else if (message.type === 'home-command') {
            if (message.action === 'navigate' && ['home', 'garage', 'options'].includes(message.value)) this.home!.currentPage = message.value;
            this.home?.host?.command(message.action, message.value, message.amount);
        } else if (message.type === 'unlock-audio') this.home?.host?.unlockAudio();
        else if (message.type === 'result-command') this.results?.host?.command(message.action);
        else if (message.type === 'transition-commit') this.transitions.get(message.id)?.commit();
        else if (message.type === 'transition-complete') {
            this.transitions.get(message.id)?.complete?.(); this.transitions.delete(message.id);
        }
    };

    send(type: string, values: Record<string, unknown> = {}): void {
        if (!this.listening) {
            native.jsbBridgeWrapper.addNativeEventListener(uiEvent, this.onEvent);
            this.listening = true;
        }
        native.reflection.callStaticMethod('com/cocos/game/NativePresentation', 'receive', '(Ljava/lang/String;)V', JSON.stringify({ type, ...values }));
    }

    transition(commit: () => void, complete?: () => void): boolean {
        if (!this.loaded) return false;
        const id = ++this.serial;
        this.transitions.set(id, { commit, complete });
        this.send('transition', { id });
        return true;
    }

    release(): void {
        if (this.home || this.results) return;
        if (this.listening) native.jsbBridgeWrapper.removeNativeEventListener(uiEvent, this.onEvent);
        this.listening = false; this.transitions.clear();
    }
}

export const androidPresentation = sys.isNative && sys.os === sys.OS.ANDROID ? new AndroidPresentation() : undefined;

export class AndroidHomePresentation {
    host?: HomeHost;
    active = false;
    currentPage: HomePage = 'home';
    private previousState = '';
    constructor(private readonly transport: AndroidPresentation) { transport.home = this; }
    get ready(): Promise<void> { return this.transport.ready; }
    get page(): HomePage { return this.currentPage; }
    connect(host: HomeHost): void {
        this.host = host;
        this.transport.send('home-connect', { state: host.state(), models: host.models() });
    }
    open(page: HomePage): void {
        this.active = true; this.currentPage = page;
        this.transport.send('home-open', { page, state: this.host!.state() });
    }
    hide(): void {
        if (!this.active) return;
        this.active = false; this.transport.send('home-hide');
    }
    sync(): void {
        const state = this.host!.state(), value = JSON.stringify(state);
        if (value === this.previousState) return;
        this.previousState = value; this.transport.send('home-state', { state });
    }
    updateModels(models: HomeModels): void { this.transport.send('home-models', { models }); }
    transition(commit: () => void, complete?: () => void): boolean { return this.transport.transition(commit, complete); }
    destroy(): void { this.hide(); this.host = undefined; this.transport.home = undefined; this.transport.release(); }
}

export class AndroidResultsPresentation {
    host?: ResultsHost;
    active = false;
    private modelsSent = false;
    constructor(private readonly transport: AndroidPresentation) { transport.results = this; }
    connect(host: ResultsHost): void { this.host = host; }
    sync(): void {
        this.active = true;
        if (!this.modelsSent) { this.transport.send('result-models', { models: this.host!.models() }); this.modelsSent = true; }
        this.transport.send('result-state', { state: this.host!.state() });
    }
    hide(): void {
        if (!this.active) return;
        this.active = false; this.transport.send('result-hide');
    }
    destroy(): void { this.hide(); this.host = undefined; this.transport.results = undefined; this.transport.release(); }
}
