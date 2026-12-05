import { EventTarget, native, sys } from 'cc';

type ReviveAdResult = 'rewarded' | 'dismissed' | 'unavailable';

export class AdMob {
    public static readonly privacyChanged = new EventTarget();
    private static nextRequestId = 0;
    private static initialized = false;
    private static privacyRequired = false;
    public static privacyPolicyUrl = '';

    public static get isAndroid () {
        return sys.isNative && sys.os === sys.OS.ANDROID;
    }

    public static initialize () {
        if (!this.isAndroid || this.initialized) return;
        const bridge = native.jsbBridgeWrapper;
        if (!bridge) return;

        this.initialized = true;
        bridge.addNativeEventListener('admob.privacy.state', value => {
            this.privacyRequired = value === 'required';
            this.privacyChanged.emit('change');
        });
        bridge.addNativeEventListener('admob.privacy.policy', value => {
            this.privacyPolicyUrl = value ?? '';
            this.privacyChanged.emit('change');
        });
        try {
            bridge.dispatchEventToNative('admob.initialize', '');
        } catch (error) {
            console.warn('AdMob initialization bridge is unavailable', error);
        }
    }

    public static get needsPrivacyOptions () {
        return this.isAndroid && this.privacyRequired;
    }

    public static showPrivacyOptions () {
        if (this.needsPrivacyOptions) {
            native.jsbBridgeWrapper?.dispatchEventToNative('admob.privacy.show', '');
        }
    }

    public static showReviveAd (): Promise<ReviveAdResult> {
        if (!this.isAndroid) return Promise.resolve('unavailable');
        const bridge = native.jsbBridgeWrapper;
        if (!bridge) return Promise.resolve('unavailable');

        const requestId = String(++this.nextRequestId);
        const event = 'admob.revive.result';
        return new Promise(resolve => {
            const finish = (result: ReviveAdResult) => {
                clearTimeout(timeout);
                bridge.removeNativeEventListener(event, onResult);
                resolve(result);
            };
            const onResult = (payload: string) => {
                const [id, result] = payload.split(':');
                if (id !== requestId) return;

                if (result === 'showing') {
                    clearTimeout(timeout);
                } else if (result === 'rewarded' || result === 'dismissed') {
                    finish(result);
                } else {
                    finish('unavailable');
                }
            };
            const timeout = setTimeout(() => finish('unavailable'), 5000);
            bridge.addNativeEventListener(event, onResult);
            try {
                bridge.dispatchEventToNative('admob.revive.show', requestId);
            } catch {
                finish('unavailable');
            }
        });
    }
}
