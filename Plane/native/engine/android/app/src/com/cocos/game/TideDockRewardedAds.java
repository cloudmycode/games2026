package com.cocos.game;

import android.app.Activity;
import android.os.Handler;
import android.os.SystemClock;
import android.util.Log;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import com.tidedock.game.BuildConfig;

final class TideDockRewardedAds {
    private static final String TAG = "TideDockAds";
    private static final long LOAD_TIMEOUT_MS = 12_000;
    private static final long AD_MAX_AGE_MS = 55 * 60 * 1000;

    private final Activity activity;
    private final Handler main;
    interface Reply {
        void accept(String id, String status);
    }

    private final Reply reply;
    private final ConsentInformation consent;
    private boolean resumed;
    private boolean closed;
    private boolean consentStarted;
    private boolean consentReady;
    private boolean privacyOpen;
    private boolean initializationStarted;
    private boolean initialized;
    private boolean loading;
    private int loadGeneration;
    private RewardedAd readyAd;
    private long loadedAt;
    private String pendingReward;
    private String presentingReward;
    private boolean earnedReward;

    TideDockRewardedAds(Activity activity, Handler main, Reply reply) {
        this.activity = activity;
        this.main = main;
        this.reply = reply;
        consent = UserMessagingPlatform.getConsentInformation(activity);
    }

    void onResume() {
        resumed = true;
        if (consentStarted) {
            preload();
            return;
        }
        consentStarted = true;
        consent.requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder().build(), () -> {
            if (closed || activity.isFinishing()) return;
            UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, error -> {
                if (error != null) Log.w(TAG, "Consent form: " + error.getErrorCode());
                finishConsent();
            });
        }, error -> {
            Log.w(TAG, "Consent update: " + error.getErrorCode());
            finishConsent();
        });
    }

    void onPause() {
        resumed = false;
        if (pendingReward != null) finishPending(pendingReward, "unavailable");
    }

    private void finishConsent() {
        if (closed) return;
        consentReady = true;
        preload();
    }

    private boolean canRequestAds() {
        return !closed && resumed && !activity.isFinishing() && consentReady && !privacyOpen && consent.canRequestAds();
    }

    private boolean privacyOptionsRequired() {
        return consent.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    void privacyStatus(String id) {
        reply.accept(id, privacyOptionsRequired() ? "done" : "unavailable");
    }

    void openPrivacyOptions(String id) {
        if (closed || !resumed || activity.isFinishing() || !privacyOptionsRequired()
            || privacyOpen || pendingReward != null || presentingReward != null) {
            reply.accept(id, "unavailable");
            return;
        }
        privacyOpen = true;
        readyAd = null;
        loading = false;
        loadGeneration++;
        reply.accept(id, "shown");
        UserMessagingPlatform.showPrivacyOptionsForm(activity, error -> {
            if (closed) return;
            privacyOpen = false;
            reply.accept(id, error == null ? "done" : "failed");
            preload();
        });
    }

    void requestReward(String id) {
        if (!canRequestAds() || pendingReward != null || presentingReward != null) {
            reply.accept(id, "unavailable");
            return;
        }
        pendingReward = id;
        if (readyAd != null && SystemClock.elapsedRealtime() - loadedAt < AD_MAX_AGE_MS) {
            showReward();
            return;
        }
        readyAd = null;
        main.postDelayed(() -> finishPending(id, "unavailable"), LOAD_TIMEOUT_MS);
        preload();
    }

    private void preload() {
        if (!canRequestAds() || readyAd != null || loading || presentingReward != null) return;
        if (!initialized) {
            if (!initializationStarted) {
                initializationStarted = true;
                MobileAds.initialize(activity, status -> main.post(() -> {
                    if (closed) return;
                    initialized = true;
                    preload();
                }));
            }
            return;
        }
        loading = true;
        int generation = ++loadGeneration;
        RewardedAd.load(activity, BuildConfig.REWARDED_AD_UNIT, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override
            public void onAdLoaded(RewardedAd ad) {
                if (closed || generation != loadGeneration) return;
                loading = false;
                readyAd = ad;
                loadedAt = SystemClock.elapsedRealtime();
                if (pendingReward != null) showReward();
            }

            @Override
            public void onAdFailedToLoad(LoadAdError error) {
                if (closed || generation != loadGeneration) return;
                loading = false;
                Log.w(TAG, "Rewarded ad load: " + error.getCode());
                if (pendingReward != null) finishPending(pendingReward, "unavailable");
            }
        });
    }

    private void showReward() {
        String id = pendingReward;
        if (!canRequestAds()) {
            finishPending(id, "unavailable");
            return;
        }
        RewardedAd ad = readyAd;
        readyAd = null;
        pendingReward = null;
        presentingReward = id;
        earnedReward = false;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdShowedFullScreenContent() {
                reply.accept(id, "shown");
            }

            @Override
            public void onAdDismissedFullScreenContent() {
                finishPresentation(id, earnedReward ? "rewarded" : "closed");
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                Log.w(TAG, "Rewarded ad show: " + error.getCode());
                finishPresentation(id, "failed");
            }
        });
        ad.show(activity, reward -> {
            if (id.equals(presentingReward)) earnedReward = true;
        });
    }

    private void finishPending(String id, String status) {
        if (!id.equals(pendingReward)) return;
        pendingReward = null;
        reply.accept(id, status);
    }

    private void finishPresentation(String id, String status) {
        if (!id.equals(presentingReward)) return;
        presentingReward = null;
        reply.accept(id, status);
        preload();
    }

    void close() {
        closed = true;
        readyAd = null;
        pendingReward = null;
        presentingReward = null;
    }
}
