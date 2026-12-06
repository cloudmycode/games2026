package com.powerboth.squadbreakout;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

final class AdMobAds {
    interface Result { void accept(String result); }

    private static final String TAG = "SquadBreakoutAds";
    private static final int ROUNDS_BETWEEN_INTERSTITIALS = 3;
    private static final long FULL_SCREEN_COOLDOWN_MS = 120_000;
    private static final long AD_EXPIRATION_MS = 55 * 60_000;
    private static final long RETRY_MS = 30_000;

    private final Activity activity;
    private final FrameLayout bannerSlot;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ConsentInformation consent;
    private boolean resumed;
    private boolean destroyed;
    private boolean consentRequested;
    private boolean consentResolved;
    private boolean privacyFormOpen;
    private boolean initializationStarted;
    private boolean initialized;
    private boolean presenting;
    private AlertDialog rewardedOffer;
    private boolean bannerWanted;
    private boolean bannerLoaded;
    private int bannerWidth;
    private AdView banner;
    private InterstitialAd interstitial;
    private RewardedAd rewarded;
    private boolean loadingInterstitial;
    private boolean loadingRewarded;
    private long interstitialLoadedAt;
    private long rewardedLoadedAt;
    private long lastFullScreenClosedAt = -FULL_SCREEN_COOLDOWN_MS;
    private int completedRounds;

    AdMobAds(Activity activity, FrameLayout bannerSlot) {
        this.activity = activity;
        this.bannerSlot = bannerSlot;
        consent = UserMessagingPlatform.getConsentInformation(activity);
        ((View) bannerSlot.getParent()).addOnLayoutChangeListener((view, left, top, right, bottom,
                oldLeft, oldTop, oldRight, oldBottom) -> {
            if (right - left != oldRight - oldLeft) refreshBanner();
        });
    }

    void resume() {
        resumed = true;
        if (banner != null) banner.resume();
        if (!consentRequested) {
            consentRequested = true;
            consent.requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder().build(),
                    () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, error -> {
                        if (error != null) Log.w(TAG, "Consent form: " + error.getMessage());
                        resolveConsent();
                    }),
                    error -> {
                        Log.w(TAG, "Consent update: " + error.getMessage());
                        resolveConsent();
                    });
        }
        refreshAds();
    }

    private void resolveConsent() {
        consentResolved = true;
        refreshAds();
    }

    private boolean mayRequestAds() {
        return !destroyed && consentResolved && !privacyFormOpen && (BuildConfig.DEBUG || consent.canRequestAds());
    }

    private void refreshAds() {
        if (!resumed || !mayRequestAds()) return;
        if (!initializationStarted) {
            initializationStarted = true;
            new Thread(() -> MobileAds.initialize(activity.getApplicationContext(), status -> handler.post(() -> {
                initialized = true;
                refreshAds();
            })), "MobileAdsInit").start();
            return;
        }
        if (!initialized) return;
        loadRewarded();
        loadInterstitial();
        refreshBanner();
    }

    boolean privacyOptionsRequired() {
        return consent.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    void showPrivacyOptions(Result result) {
        if (!resumed || isPresenting() || !privacyOptionsRequired()) {
            result.accept("unavailable");
            return;
        }
        privacyFormOpen = true;
        clearBanner();
        rewarded = null;
        interstitial = null;
        UserMessagingPlatform.showPrivacyOptionsForm(activity, error -> {
            privacyFormOpen = false;
            resolveConsent();
            result.accept(error == null ? "closed" : "unavailable");
        });
    }

    boolean isPresenting() { return presenting || privacyFormOpen || rewardedOffer != null; }

    void setBannerWanted(boolean wanted) {
        bannerWanted = wanted;
        if (!wanted) clearBanner();
        else refreshBanner();
    }

    void refreshBanner() {
        if (!resumed || !initialized || !mayRequestAds() || !bannerWanted || presenting) return;
        View root = (View) bannerSlot.getParent();
        int availablePixels = root.getWidth() - root.getPaddingLeft() - root.getPaddingRight();
        int width = (int) (availablePixels / activity.getResources().getDisplayMetrics().density);
        if (width <= 0) return;
        if (banner != null && bannerWidth == width) return;
        clearBanner();

        AdView view = new AdView(activity);
        banner = view;
        bannerWidth = width;
        view.setAdUnitId(BuildConfig.BANNER_ID);
        view.setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, width));
        view.setAdListener(new AdListener() {
            @Override
            public void onAdLoaded() {
                if (banner != view || !bannerWanted || !mayRequestAds()) return;
                if (!bannerLoaded) Log.d(TAG, "Lobby banner loaded");
                bannerLoaded = true;
                bannerSlot.setVisibility(View.VISIBLE);
            }

            @Override
            public void onAdFailedToLoad(LoadAdError error) {
                if (banner != view) return;
                Log.d(TAG, "Lobby banner unavailable: " + error.getCode());
                if (!bannerLoaded) {
                    clearBanner();
                    handler.postDelayed(AdMobAds.this::refreshBanner, RETRY_MS);
                }
            }
        });
        bannerSlot.addView(view, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER_HORIZONTAL));
        view.loadAd(new AdRequest.Builder().build());
    }

    private void clearBanner() {
        bannerSlot.setVisibility(View.GONE);
        if (banner == null) return;
        bannerSlot.removeView(banner);
        banner.destroy();
        banner = null;
        bannerLoaded = false;
    }

    void levelBreak(Result result) {
        completedRounds = Math.min(ROUNDS_BETWEEN_INTERSTITIALS, completedRounds + 1);
        long now = SystemClock.elapsedRealtime();
        if (completedRounds < ROUNDS_BETWEEN_INTERSTITIALS || now - lastFullScreenClosedAt < FULL_SCREEN_COOLDOWN_MS
                || !canShowFullScreen() || interstitial == null || now - interstitialLoadedAt >= AD_EXPIRATION_MS) {
            loadInterstitial();
            result.accept("skipped");
            return;
        }
        InterstitialAd ad = interstitial;
        interstitial = null;
        presenting = true;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdShowedFullScreenContent() {
                completedRounds = 0;
                Log.d(TAG, "Level break interstitial shown");
            }

            @Override
            public void onAdDismissedFullScreenContent() { finishFullScreen(result, "closed", true); }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                finishFullScreen(result, "skipped", false);
            }
        });
        ad.show(activity);
    }

    void confirmRewarded(String offer, String watch, String decline, Result result) {
        if (!canShowFullScreen() || rewarded == null || SystemClock.elapsedRealtime() - rewardedLoadedAt >= AD_EXPIRATION_MS) {
            loadRewarded();
            result.accept("unavailable");
            return;
        }
        boolean[] accepted = {false};
        rewardedOffer = new AlertDialog.Builder(activity)
                .setMessage(offer)
                .setPositiveButton(watch, (dialog, button) -> accepted[0] = true)
                .setNegativeButton(decline, null)
                .create();
        rewardedOffer.setOnDismissListener(dialog -> {
            rewardedOffer = null;
            if (destroyed) return;
            if (accepted[0] && resumed && mayRequestAds() && rewarded != null
                    && SystemClock.elapsedRealtime() - rewardedLoadedAt < AD_EXPIRATION_MS) {
                showRewarded(result);
            } else {
                result.accept(accepted[0] ? "unavailable" : "declined");
                refreshAds();
            }
        });
        rewardedOffer.show();
    }

    private void showRewarded(Result result) {
        RewardedAd ad = rewarded;
        rewarded = null;
        presenting = true;
        // A skipped video never earns a game reward. Deliver the result after closing the ad.
        boolean[] earned = {false};
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdShowedFullScreenContent() { Log.d(TAG, "Rewarded ad shown"); }

            @Override
            public void onAdDismissedFullScreenContent() {
                finishFullScreen(result, earned[0] ? "earned" : "dismissed", true);
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                finishFullScreen(result, "unavailable", false);
            }
        });
        ad.show(activity, reward -> earned[0] = true);
    }

    private boolean canShowFullScreen() {
        return resumed && !isPresenting() && mayRequestAds() && activity.hasWindowFocus();
    }

    private void finishFullScreen(Result result, String outcome, boolean wasShown) {
        if (!presenting || destroyed) return;
        presenting = false;
        if (wasShown) lastFullScreenClosedAt = SystemClock.elapsedRealtime();
        Log.d(TAG, "Full-screen result: " + outcome);
        result.accept(outcome);
        refreshAds();
    }

    private boolean canPreload() { return resumed && initialized && mayRequestAds() && !presenting; }

    private void loadInterstitial() {
        if (!canPreload() || loadingInterstitial
                || (interstitial != null && SystemClock.elapsedRealtime() - interstitialLoadedAt < AD_EXPIRATION_MS)) return;
        interstitial = null;
        loadingInterstitial = true;
        InterstitialAd.load(activity, BuildConfig.INTERSTITIAL_ID, new AdRequest.Builder().build(),
                new InterstitialAdLoadCallback() {
                    @Override
                    public void onAdLoaded(InterstitialAd ad) {
                        loadingInterstitial = false;
                        if (!mayRequestAds()) return;
                        interstitial = ad;
                        interstitialLoadedAt = SystemClock.elapsedRealtime();
                        Log.d(TAG, "Interstitial loaded");
                    }

                    @Override
                    public void onAdFailedToLoad(LoadAdError error) {
                        loadingInterstitial = false;
                        Log.d(TAG, "Interstitial unavailable: " + error.getCode());
                        if (!destroyed) handler.postDelayed(AdMobAds.this::loadInterstitial, RETRY_MS);
                    }
                });
    }

    private void loadRewarded() {
        if (!canPreload() || loadingRewarded
                || (rewarded != null && SystemClock.elapsedRealtime() - rewardedLoadedAt < AD_EXPIRATION_MS)) return;
        rewarded = null;
        loadingRewarded = true;
        RewardedAd.load(activity, BuildConfig.REWARDED_ID, new AdRequest.Builder().build(),
                new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(RewardedAd ad) {
                        loadingRewarded = false;
                        if (!mayRequestAds()) return;
                        rewarded = ad;
                        rewardedLoadedAt = SystemClock.elapsedRealtime();
                        Log.d(TAG, "Rewarded ad loaded");
                    }

                    @Override
                    public void onAdFailedToLoad(LoadAdError error) {
                        loadingRewarded = false;
                        Log.d(TAG, "Rewarded ad unavailable: " + error.getCode());
                        if (!destroyed) handler.postDelayed(AdMobAds.this::loadRewarded, RETRY_MS);
                    }
                });
    }

    void pause() {
        resumed = false;
        if (banner != null) banner.pause();
    }

    void destroy() {
        destroyed = true;
        handler.removeCallbacksAndMessages(null);
        if (rewardedOffer != null) rewardedOffer.dismiss();
        clearBanner();
        rewarded = null;
        interstitial = null;
    }
}
