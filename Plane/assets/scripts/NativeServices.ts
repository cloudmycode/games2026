import { native, sys } from 'cc';

export type ServiceResult = 'rewarded' | 'closed' | 'unavailable' | 'failed' | 'done';
let requestNumber = 0;

export function requestNativeService(service: 'reward' | 'review' | 'adPrivacyStatus' | 'adPrivacy'): Promise<ServiceResult> {
    if (!sys.isNative) return Promise.resolve('unavailable');
    return new Promise(resolve => {
        const id = `${Date.now()}-${++requestNumber}`;
        const event = `TideDock.result.${id}`;
        let finished = false;
        let timer: ReturnType<typeof setTimeout>;
        const finish = (result: ServiceResult) => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            native.jsbBridgeWrapper.removeAllListenersForEvent(event);
            resolve(result);
        };
        timer = setTimeout(() => finish('unavailable'), 35000);
        try {
            native.jsbBridgeWrapper.addNativeEventListener(event, status => {
                if (status === 'shown') {
                    clearTimeout(timer);
                    return;
                }
                if (status === 'rewarded' || status === 'closed' || status === 'failed' || status === 'done') finish(status);
                else finish('unavailable');
            });
            native.jsbBridgeWrapper.dispatchEventToNative(`TideDock.${service}`, id);
        } catch {
            finish('unavailable');
        }
    });
}
