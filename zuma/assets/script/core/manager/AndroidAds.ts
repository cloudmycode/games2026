import { native, sys } from 'cc';

type RewardedResult = 'rewarded' | 'closed' | 'unavailable';

export default class AndroidAds {
    static rewardedReady = false;
    static privacyRequired = false;

    private static listening = false;
    private static nextRequest = 0;
    private static pending: { id: string; finish: (result: RewardedResult) => void } | null = null;
    private static readonly privacyListeners = new Set<() => void>();

    static prepare(): void {
        if (!(sys.isNative && sys.os === sys.OS.ANDROID)) return;

        const bridge = native.jsbBridgeWrapper;
        if (!this.listening) {
            this.listening = true;
            bridge.addNativeEventListener('ZumaAdsRewardedReady', value => { this.rewardedReady = value === '1'; });
            bridge.addNativeEventListener('ZumaAdsPrivacyRequired', value => {
                this.privacyRequired = value === '1';
                this.privacyListeners.forEach(listener => listener());
            });
            bridge.addNativeEventListener('ZumaAdsRewardedResult', value => {
                const [id, outcome] = value.split(':');
                const pending = this.pending;
                if (!pending || id !== pending.id) return;
                this.pending = null;
                pending.finish(outcome === 'rewarded' || outcome === 'closed' ? outcome : 'unavailable');
            });
        }
        bridge.dispatchEventToNative('ZumaAdsPrepare');
    }

    static showRewarded(finish: (result: RewardedResult) => void): void {
        if (!this.rewardedReady || this.pending) {
            finish('unavailable');
            return;
        }
        this.rewardedReady = false;
        const id = String(++this.nextRequest);
        this.pending = { id, finish };
        native.jsbBridgeWrapper.dispatchEventToNative('ZumaAdsShowRewarded', id);
    }

    static onPrivacyChange(listener: () => void): () => void {
        this.privacyListeners.add(listener);
        return () => this.privacyListeners.delete(listener);
    }

    static showPrivacyOptions(): void {
        if (this.privacyRequired) native.jsbBridgeWrapper.dispatchEventToNative('ZumaAdsShowPrivacy');
    }
}
