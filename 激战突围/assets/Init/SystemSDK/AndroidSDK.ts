import EventManager from '../Managers/EventManager';
import { EventTypes } from '../Managers/EventTypes';
import { Language } from '../Language';
import { AudioSystem } from '../SystemAudio/AudioSystem';
import SDK from './SDK';

type Bridge = { postMessage(message: string): void; onmessage: (event: MessageEvent) => void };
type RewardCallbacks = { success?: Function; fail?: Function; cancel?: Function; offer?: string; quantity?: number | string };

export class AndroidSDK extends SDK {
    private static nextId = 0;
    private static pending = new Map<number, (result: string) => void>();
    private rewardedInProgress = false;

    private static get bridge(): Bridge | undefined {
        return (window as Window & { SquadBreakoutAndroid?: Bridge }).SquadBreakoutAndroid;
    }

    public static get available() { return !!this.bridge; }
    public static get isAndroidApp() {
        return this.available || window.location?.origin === 'https://appassets.androidplatform.net';
    }

    protected onEvents() {
        const bridge = AndroidSDK.bridge;
        if (bridge) {
            bridge.onmessage = event => {
                const { id, result } = JSON.parse(event.data);
                const complete = AndroidSDK.pending.get(id);
                if (complete) complete(result);
            };
        }
        EventManager.on(EventTypes.SDKEvents.ShowVideo, this.showRewardedVideo, this);
        EventManager.on(EventTypes.SDKEvents.Share, this.share, this);
    }

    private static request(action: string, details: Record<string, string> = {}): Promise<string> {
        const bridge = this.bridge;
        if (!bridge) return Promise.resolve('unavailable');
        return new Promise(resolve => {
            const id = ++this.nextId;
            const complete = (result: string) => {
                this.pending.delete(id);
                if (timeout) clearTimeout(timeout);
                resolve(result);
            };
            // A lost activity or WebView reply must never block a round transition.
            const timeout = action === 'levelBreak' ? setTimeout(() => complete('unavailable'), 180000) : null;
            this.pending.set(id, complete);
            try {
                bridge.postMessage(JSON.stringify({ id, action, ...details }));
            } catch (_) {
                complete('unavailable');
            }
        });
    }

    public static setBanner(visible: boolean) {
        this.bridge.postMessage(JSON.stringify({ action: 'banner', value: visible }));
    }

    public static async roundFinished() {
        AudioSystem.pauseBGM();
        try {
            await this.request('levelBreak');
        } finally {
            AudioSystem.resumeBGM();
        }
    }

    protected async showRewardedVideo(callback: Function | RewardCallbacks) {
        const callbacks = typeof callback === 'function' ? { success: callback } : callback || {};
        if (this.rewardedInProgress) {
            callbacks.fail?.();
            return;
        }
        this.rewardedInProgress = true;
        AudioSystem.pauseBGM();
        const result = await AndroidSDK.request('rewarded', {
            offer: Language.t(callbacks.offer || '观看广告以领取游戏内奖励。').replace('%d', String(callbacks.quantity)),
            watch: Language.t('观看广告'),
            decline: Language.t('暂不观看'),
        });
        this.rewardedInProgress = false;
        AudioSystem.resumeBGM();
        if (result === 'earned') {
            callbacks.success?.();
        } else if (result === 'dismissed' || result === 'declined') {
            callbacks.cancel?.();
            if (result === 'dismissed') this.showMessage('广告未看完，未获得奖励。');
        } else {
            callbacks.fail?.();
            this.showMessage('广告暂不可用，请稍后再试。');
        }
    }

    protected async share() {
        if (await AndroidSDK.request('share') === 'unavailable') this.showMessage('暂时无法打开分享。');
    }

    public static async privacyOptionsRequired() { return await this.request('privacyStatus') === 'required'; }
    public static async showPrivacyPolicy() {
        await this.request('privacyPolicy', { close: Language.t('关闭') });
    }


    public static async showPrivacyOptions() {
        if (await this.request('privacyOptions') === 'unavailable') {
            EventManager.emit(EventTypes.GameEvents.ShowTips, '暂时无法打开广告隐私设置。');
        }
    }
}
