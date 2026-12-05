package com.cocos.game;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.util.Log;

import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridgeWrapper;
import com.google.android.libraries.ads.mobile.sdk.MobileAds;
import com.google.android.libraries.ads.mobile.sdk.common.AdRequest;
import com.google.android.libraries.ads.mobile.sdk.common.FullScreenContentError;
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError;
import com.google.android.libraries.ads.mobile.sdk.common.PreloadCallback;
import com.google.android.libraries.ads.mobile.sdk.common.PreloadConfiguration;
import com.google.android.libraries.ads.mobile.sdk.common.ResponseInfo;
import com.google.android.libraries.ads.mobile.sdk.initialization.InitializationConfig;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAd;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAdEventCallback;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAdPreloader;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

final class ReviveAds {
    private static final String TAG = "ReviveAds";
    private static final String APP_ID_KEY = "com.google.android.gms.ads.APPLICATION_ID";
    private static final String PRIVACY_POLICY_KEY = "com.cocos.game.PRIVACY_POLICY_URL";
    private static final String RELEASE_UNIT = "ca-app-pub-7579918370231503/7883695491";
    private static final String TEST_UNIT = "ca-app-pub-3940256099942544/5224354917";

    private final Activity activity;
    private final JsbBridgeWrapper bridge;
    private final ConsentInformation consent;
    private final String unitId;
    private final String appId;
    private final String privacyPolicyUrl;
    private final boolean testAds;
    private final JsbBridgeWrapper.OnScriptEventListener initializeListener;
    private final JsbBridgeWrapper.OnScriptEventListener reviveListener;
    private final JsbBridgeWrapper.OnScriptEventListener privacyListener;

    private boolean closed;
    private boolean consentRequested;
    private boolean consentPending;
    private boolean initializationStarted;
    private boolean sdkReady;
    private boolean preloading;
    private String activeRequest;

    ReviveAds(Activity activity) {
        this.activity = activity;
        bridge = JsbBridgeWrapper.getInstance();
        consent = UserMessagingPlatform.getConsentInformation(activity);
        try {
            ApplicationInfo info = activity.getPackageManager().getApplicationInfo(
                activity.getPackageName(), PackageManager.GET_META_DATA);
            appId = info.metaData.getString(APP_ID_KEY);
            privacyPolicyUrl = info.metaData.getString(PRIVACY_POLICY_KEY, "");
        } catch (PackageManager.NameNotFoundException error) {
            throw new IllegalStateException("Android app metadata is unavailable", error);
        }
        testAds = (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        unitId = testAds ? TEST_UNIT : RELEASE_UNIT;

        initializeListener = ignored -> activity.runOnUiThread(this::requestConsent);
        reviveListener = requestId -> activity.runOnUiThread(() -> show(requestId));
        privacyListener = ignored -> activity.runOnUiThread(this::showPrivacyOptions);
        bridge.addScriptEventListener("admob.initialize", initializeListener);
        bridge.addScriptEventListener("admob.revive.show", reviveListener);
        bridge.addScriptEventListener("admob.privacy.show", privacyListener);
    }

    private void requestConsent() {
        if (closed || consentRequested) return;

        send("admob.privacy.policy", privacyPolicyUrl);
        consentRequested = true;
        if (testAds) {
            initializeSdk();
            return;
        }
        consentPending = true;
        consent.requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder().build(),
            () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, error -> {
                if (error != null) Log.w(TAG, "Consent form: " + error.getMessage());
                onConsentFinished();
            }),
            error -> {
                Log.w(TAG, "Consent update: " + error.getMessage());
                onConsentFinished();
            });
    }

    private void onConsentFinished() {
        if (closed) return;

        consentPending = false;
        boolean privacyRequired = consent.getPrivacyOptionsRequirementStatus()
            == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
        send("admob.privacy.state", privacyRequired ? "required" : "hidden");

        if (consent.canRequestAds()) initializeSdk();
    }

    private void initializeSdk() {
        if (sdkReady) {
            preload();
            return;
        }
        if (initializationStarted) return;

        initializationStarted = true;
        new Thread(() -> {
            try {
                MobileAds.initialize(activity.getApplicationContext(), new InitializationConfig.Builder(appId).build(),
                    status -> activity.runOnUiThread(() -> {
                        if (closed) return;
                        sdkReady = true;
                        preload();
                    }));
            } catch (Exception error) {
                Log.e(TAG, "Ad SDK initialization failed", error);
                activity.runOnUiThread(() -> initializationStarted = false);
            }
        }, "AdMobInit").start();
    }

    private void preload() {
        if (closed || !sdkReady || !canRequestAds() || preloading) return;

        AdRequest request = new AdRequest.Builder(unitId).build();
        preloading = RewardedAdPreloader.start(unitId, new PreloadConfiguration(request, 1), new PreloadCallback() {
            @Override
            public void onAdPreloaded(String preloadId, ResponseInfo responseInfo) {
                Log.i(TAG, "Rewarded ad ready");
            }

            @Override
            public void onAdFailedToPreload(String preloadId, LoadAdError error) {
                Log.w(TAG, "Rewarded ad load: " + error.getMessage());
            }
        });
    }

    private void show(String requestId) {
        if (closed || activity.isFinishing() || activeRequest != null || !canRequestAds()) {
            result(requestId, "unavailable");
            return;
        }

        RewardedAd ad = preloading ? RewardedAdPreloader.pollAd(unitId) : null;
        if (ad == null) {
            initializeSdk();
            result(requestId, "unavailable");
            return;
        }

        activeRequest = requestId;
        final boolean[] earnedReward = {false};
        ad.setAdEventCallback(new RewardedAdEventCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                activity.runOnUiThread(() -> complete(requestId, earnedReward[0] ? "rewarded" : "dismissed"));
            }

            @Override
            public void onAdFailedToShowFullScreenContent(FullScreenContentError error) {
                Log.w(TAG, "Rewarded ad show: " + error.getMessage());
                activity.runOnUiThread(() -> complete(requestId, "unavailable"));
            }
        });

        try {
            result(requestId, "showing");
            ad.show(activity, reward -> activity.runOnUiThread(() -> earnedReward[0] = true));
        } catch (RuntimeException error) {
            Log.w(TAG, "Rewarded ad could not open", error);
            complete(requestId, "unavailable");
        }
    }

    private boolean canRequestAds() {
        return testAds || (!consentPending && consent.canRequestAds());
    }

    private void complete(String requestId, String status) {
        if (!requestId.equals(activeRequest)) return;
        activeRequest = null;
        result(requestId, status);
    }

    private void result(String requestId, String status) {
        Log.i(TAG, "Revive " + requestId + ": " + status);
        send("admob.revive.result", requestId + ":" + status);
    }

    private void showPrivacyOptions() {
        if (closed || consentPending || activeRequest != null || consent.getPrivacyOptionsRequirementStatus()
            != ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED) return;

        consentPending = true;
        stopPreload();
        UserMessagingPlatform.showPrivacyOptionsForm(activity, error -> {
            if (error != null) Log.w(TAG, "Privacy options: " + error.getMessage());
            onConsentFinished();
        });
    }

    private void stopPreload() {
        if (!preloading) return;
        RewardedAdPreloader.destroy(unitId);
        preloading = false;
    }

    private void send(String event, String value) {
        CocosHelper.runOnGameThread(() -> bridge.dispatchEventToScript(event, value));
    }

    void close() {
        closed = true;
        stopPreload();
        bridge.removeScriptEventListener("admob.initialize", initializeListener);
        bridge.removeScriptEventListener("admob.revive.show", reviveListener);
        bridge.removeScriptEventListener("admob.privacy.show", privacyListener);
    }
}
