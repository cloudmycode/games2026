// Fill in the rewarded video placement ID from the WeChat Mini Game dashboard.
const WECHAT_REFILL_AD_UNIT_ID = '';

export type RefillAdResult = 'earned' | 'closed' | 'unavailable';
type CloseListener = (result?: {isEnded: boolean}) => void;

interface RewardedVideoAd {
  load(): Promise<void>;
  show(): Promise<void>;
  onClose(listener: CloseListener): void;
  offClose(listener: CloseListener): void;
  onError(listener: () => void): void;
  offError(listener: () => void): void;
}

interface WeChatAdsApi {
  createRewardedVideoAd(options: {adUnitId: string}): RewardedVideoAd;
}

declare const wx: WeChatAdsApi | undefined;

interface Presentation {
  resolve: (result: RefillAdResult) => void;
  shown: boolean;
}

export class WeChatRefillAds {
  private ad?: RewardedVideoAd;
  private pending?: Presentation;

  constructor(private readonly adUnitId = WECHAT_REFILL_AD_UNIT_ID,
    private readonly api = typeof wx === 'undefined' ? undefined : wx) {}

  get available(): boolean {
    return /^adunit-[\da-f]+$/i.test(this.adUnitId) && typeof this.api?.createRewardedVideoAd === 'function';
  }

  prepare(): void {
    if (this.ad || !this.api || !this.available) return;
    try {
      const ad = this.api.createRewardedVideoAd({adUnitId: this.adUnitId});
      ad.onClose(this.onClose);
      ad.onError(this.onError);
      this.ad = ad;
    } catch {
      // Try again when the player taps the refill button.
    }
  }

  show(): Promise<RefillAdResult> {
    this.prepare();
    const ad = this.ad;
    if (!ad || this.pending) return Promise.resolve('unavailable');
    return new Promise(resolve => {
      const presentation = {resolve, shown: false};
      this.pending = presentation;
      void this.present(ad, presentation);
    });
  }

  dispose(): void {
    this.ad?.offClose(this.onClose);
    this.ad?.offError(this.onError);
    this.ad = undefined;
    this.finish('unavailable');
  }

  private async present(ad: RewardedVideoAd, presentation: Presentation): Promise<void> {
    try {
      try {
        await ad.show();
      } catch {
        // WeChat may require explicitly loading an ad before trying to show it again.
        if (this.pending !== presentation) return;
        await ad.load();
        if (this.pending !== presentation) return;
        await ad.show();
      }
      presentation.shown = true;
    } catch {
      if (this.pending === presentation) this.finish('unavailable');
    }
  }

  private onClose: CloseListener = result => this.finish(result?.isEnded === true ? 'earned' : 'closed');

  private onError = (): void => {
    if (this.pending?.shown) this.finish('unavailable');
  };

  private finish(result: RefillAdResult): void {
    const pending = this.pending;
    this.pending = undefined;
    pending?.resolve(result);
  }
}
