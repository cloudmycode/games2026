package com.cocos.game;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridgeWrapper;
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

final class ZumaAdMob {
    private static final String TAG = "ZumaAdMob";
    private static final String PREPARE = "ZumaAdsPrepare";
    private static final String SHOW = "ZumaAdsShowRewarded";
    private static final String PRIVACY = "ZumaAdsShowPrivacy";
    private static final String READY = "ZumaAdsRewardedReady";
    private static final String RESULT = "ZumaAdsRewardedResult";
    private static final String PRIVACY_REQUIRED = "ZumaAdsPrivacyRequired";
    private static final long AD_MAX_AGE_MS = 50 * 60 * 1000L;
    private static final long LOAD_RETRY_MS = 45_000L;

    private final Activity activity;
    private final JsbBridgeWrapper bridge = JsbBridgeWrapper.getInstance();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable refreshRewarded = this::loadRewarded;
    private final ConsentInformation consent;
    private final JsbBridgeWrapper.OnScriptEventListener prepareListener;
    private final JsbBridgeWrapper.OnScriptEventListener showListener;
    private final JsbBridgeWrapper.OnScriptEventListener privacyListener;

    private boolean resumed;
    private volatile boolean destroyed;
    private boolean consentRequested;
    private boolean consentFormOpen;
    private boolean sdkStarting;
    private boolean sdkReady;
    private boolean adLoading;
    private int loadGeneration;
    private RewardedAd rewarded;
    private long loadedAt;
    private String activeRequest;
    private boolean earned;

    ZumaAdMob(Activity activity) {
        this.activity = activity;
        consent = UserMessagingPlatform.getConsentInformation(activity);
        prepareListener = ignored -> activity.runOnUiThread(this::prepare);
        showListener = request -> activity.runOnUiThread(() -> show(request));
        privacyListener = ignored -> activity.runOnUiThread(this::showPrivacyOptions);
        bridge.addScriptEventListener(PREPARE, prepareListener);
        bridge.addScriptEventListener(SHOW, showListener);
        bridge.addScriptEventListener(PRIVACY, privacyListener);
    }

    void onResume() {
        resumed = true;
        loadRewarded();
    }

    void onPause() {
        resumed = false;
    }

    void destroy() {
        destroyed = true;
        handler.removeCallbacksAndMessages(null);
        bridge.removeScriptEventListener(PREPARE, prepareListener);
        bridge.removeScriptEventListener(SHOW, showListener);
        bridge.removeScriptEventListener(PRIVACY, privacyListener);
    }

    private void prepare() {
        if (destroyed) return;
        if (consentRequested) {
            publishState();
            startSdk();
            return;
        }

        consentRequested = true;
        consentFormOpen = true;
        consent.requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder().build(),
                () -> {
                    if (destroyed) return;
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, error -> {
                        if (error != null) Log.w(TAG, "Consent form: " + error.getMessage());
                        finishConsent();
                    });
                }, error -> {
                    Log.w(TAG, "Consent update: " + error.getMessage());
                    finishConsent();
                });
    }

    private void showPrivacyOptions() {
        if (destroyed || !resumed || consentFormOpen || activeRequest != null || !requiresPrivacyOptions()) return;
        consentFormOpen = true;
        handler.removeCallbacks(refreshRewarded);
        rewarded = null;
        adLoading = false;
        loadGeneration++;
        publishState();
        UserMessagingPlatform.showPrivacyOptionsForm(activity, error -> {
            if (error != null) Log.w(TAG, "Privacy options: " + error.getMessage());
            finishConsent();
        });
    }

    private void finishConsent() {
        if (destroyed) return;
        consentFormOpen = false;
        publishState();
        startSdk();
    }

    private boolean requiresPrivacyOptions() {
        return consent.getPrivacyOptionsRequirementStatus() ==
                ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    private void startSdk() {
        if (consentFormOpen || !consent.canRequestAds()) return;
        if (sdkReady) {
            loadRewarded();
            return;
        }
        if (sdkStarting) return;
        sdkStarting = true;
        new Thread(() -> MobileAds.initialize(activity.getApplicationContext(), status ->
                activity.runOnUiThread(() -> {
                    if (destroyed) return;
                    sdkReady = true;
                    loadRewarded();
                })), "ZumaAdMobInit").start();
    }

    private boolean hasFreshAd() {
        return rewarded != null && SystemClock.elapsedRealtime() - loadedAt < AD_MAX_AGE_MS;
    }

    private void loadRewarded() {
        if (destroyed || !resumed || !sdkReady || consentFormOpen || !consent.canRequestAds()
                || adLoading || activeRequest != null || hasFreshAd()) return;
        if (rewarded != null) {
            rewarded = null;
            publishState();
        }
        adLoading = true;
        int generation = ++loadGeneration;
        RewardedAd.load(activity, BuildConfig.ZUMA_REWARDED_AD_UNIT, new AdRequest.Builder().build(),
                new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(RewardedAd ad) {
                        if (destroyed || loadGeneration != generation) return;
                        adLoading = false;
                        if (!consent.canRequestAds()) return;
                        rewarded = ad;
                        loadedAt = SystemClock.elapsedRealtime();
                        handler.removeCallbacks(refreshRewarded);
                        handler.postDelayed(refreshRewarded, AD_MAX_AGE_MS);
                        publishState();
                    }

                    @Override
                    public void onAdFailedToLoad(LoadAdError error) {
                        if (destroyed || loadGeneration != generation) return;
                        adLoading = false;
                        Log.i(TAG, "Rewarded load: " + error.getCode() + " " + error.getMessage());
                        publishState();
                        handler.postDelayed(ZumaAdMob.this::loadRewarded, LOAD_RETRY_MS);
                    }
                });
    }

    private void show(String request) {
        if (destroyed) return;
        if (!resumed || consentFormOpen || !consent.canRequestAds() || activeRequest != null || !hasFreshAd()) {
            send(RESULT, request + ":unavailable");
            publishState();
            loadRewarded();
            return;
        }

        final RewardedAd ad = rewarded;
        handler.removeCallbacks(refreshRewarded);
        rewarded = null;
        activeRequest = request;
        earned = false;
        publishState();
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                finishShow(request, earned ? "rewarded" : "closed");
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                Log.w(TAG, "Rewarded show: " + error.getMessage());
                finishShow(request, "unavailable");
            }
        });
        ad.show(activity, reward -> {
            if (request.equals(activeRequest)) earned = true;
        });
    }

    private void finishShow(String request, String result) {
        if (destroyed || !request.equals(activeRequest)) return;
        activeRequest = null;
        send(RESULT, request + ":" + result);
        loadRewarded();
    }

    private void publishState() {
        send(READY, hasFreshAd() && !consentFormOpen && consent.canRequestAds() ? "1" : "0");
        send(PRIVACY_REQUIRED, requiresPrivacyOptions() ? "1" : "0");
    }

    private void send(String event, String data) {
        CocosHelper.runOnGameThreadAtForeground(() -> {
            if (!destroyed) bridge.dispatchEventToScript(event, data);
        });
    }
}
