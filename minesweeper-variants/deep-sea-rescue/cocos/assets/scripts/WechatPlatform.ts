type AdClose = { isEnded: boolean };
type RewardedVideoAd = {
    show(): Promise<void>;
    load(): Promise<void>;
    onClose(listener: (result: AdClose) => void): void;
    offClose(listener: (result: AdClose) => void): void;
    onError(listener: (error: unknown) => void): void;
    offError(listener: (error: unknown) => void): void;
};
type WechatApi = {
    vibrateShort?: (options: { type: 'light'; fail: () => void }) => void;
    createRewardedVideoAd?: (options: { adUnitId: string }) => RewardedVideoAd;
};
declare const wx: WechatApi | undefined;

export function vibrateFault(): void {
    if (typeof wx !== 'undefined') wx.vibrateShort?.({ type: 'light', fail: () => {} });
}

export function hasRewardedAds(adUnitId: string): boolean {
    return Boolean(adUnitId && typeof wx !== 'undefined' && wx.createRewardedVideoAd);
}

export function showRewardedAd(adUnitId: string): Promise<boolean> {
    const ad = typeof wx !== 'undefined' ? wx.createRewardedVideoAd?.({ adUnitId }) : undefined;
    if (!ad) return Promise.reject(new Error('Rewarded video is unavailable.'));
    return new Promise((resolve, reject) => {
        const cleanup = () => {
            ad.offClose(close);
            ad.offError(error);
        };
        const close = (result: AdClose) => {
            cleanup();
            resolve(result?.isEnded === true);
        };
        const error = (reason: unknown) => {
            cleanup();
            reject(reason);
        };
        ad.onClose(close);
        ad.onError(error);
        ad.show().catch(() => ad.load().then(() => ad.show())).catch(error);
    });
}
