package com.cocos.game;

import android.content.pm.ApplicationInfo;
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
import com.google.android.ump.FormError;
import com.google.android.ump.UserMessagingPlatform;
import com.popitforme.waterpuzzle.R;

public final class RefillAds {
    private static final String TAG = "PopItAdMob";
    private static final long MAX_AD_AGE_MS = 60 * 60 * 1000L;
    private static volatile RefillAds current;

    private final AppActivity activity;
    private final ConsentInformation consent;
    private final String adUnit;
    private boolean checkingConsent;
    private boolean consentChecked;
    private boolean privacyFormOpen;
    private boolean initializing;
    private boolean initialized;
    private boolean loading;
    private int consentGeneration;
    private long loadedAt;
    private RewardedAd cachedAd;
    private String showingRequest;

    private RefillAds(AppActivity activity) {
        this.activity = activity;
        consent = UserMessagingPlatform.getConsentInformation(activity);
        boolean debug = (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        adUnit = activity.getString(debug ? R.string.admob_test_refill_unit_id : R.string.admob_refill_unit_id);
    }

    static void attach(AppActivity activity) {
        current = new RefillAds(activity);
    }

    static void detach(AppActivity activity) {
        RefillAds ads = current;
        if (ads != null && ads.activity == activity) current = null;
    }

    public static void prepare() {
        RefillAds ads = current;
        if (ads != null) ads.activity.runOnUiThread(ads::requestConsent);
    }

    public static boolean show(String request) {
        RefillAds ads = current;
        if (ads == null || !ads.isActive()) return false;
        ads.activity.runOnUiThread(() -> ads.showRewarded(request));
        return true;
    }

    public static void showPrivacyOptions() {
        RefillAds ads = current;
        if (ads != null) ads.activity.runOnUiThread(ads::openPrivacyForm);
    }

    private boolean isActive() {
        return current == this && !activity.isFinishing() && !activity.isDestroyed();
    }

    private void emit(String event, String data) {
        CocosHelper.runOnGameThread(() -> {
            if (current == this) JsbBridgeWrapper.getInstance().dispatchEventToScript(event, data);
        });
    }

    private boolean needsPrivacyOptions() {
        return consent.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    private void emitPrivacyOptions() {
        emit("admobPrivacy", needsPrivacyOptions() ? "required" : "hidden");
    }

    private void requestConsent() {
        if (!isActive() || checkingConsent || privacyFormOpen) return;
        if (consentChecked) {
            emitPrivacyOptions();
            prepareAds();
            return;
        }
        checkingConsent = true;
        ConsentRequestParameters parameters = new ConsentRequestParameters.Builder().build();
        consent.requestConsentInfoUpdate(activity, parameters, () -> {
            if (!isActive()) return;
            UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, this::completeConsent);
        }, this::completeConsent);
    }

    private void completeConsent(FormError error) {
        if (!isActive()) return;
        checkingConsent = false;
        consentChecked = error == null;
        if (error != null) Log.i(TAG, "Consent update unavailable: " + error.getErrorCode());
        emitPrivacyOptions();
        prepareAds();
    }

    private void openPrivacyForm() {
        if (!isActive() || checkingConsent || privacyFormOpen || showingRequest != null || !needsPrivacyOptions()) return;
        privacyFormOpen = true;
        cachedAd = null;
        consentGeneration++;
        UserMessagingPlatform.showPrivacyOptionsForm(activity, error -> {
            if (!isActive()) return;
            privacyFormOpen = false;
            if (error != null) Log.i(TAG, "Privacy options unavailable: " + error.getErrorCode());
            emitPrivacyOptions();
            prepareAds();
        });
    }

    private void prepareAds() {
        if (!isActive() || checkingConsent || privacyFormOpen || !consent.canRequestAds()) return;
        if (initialized) {
            loadAd();
            return;
        }
        if (initializing) return;
        initializing = true;
        new Thread(() -> {
            if (!isActive()) return;
            MobileAds.initialize(activity.getApplicationContext(), status -> activity.runOnUiThread(() -> {
                if (!isActive()) return;
                initializing = false;
                initialized = true;
                loadAd();
            }));
        }, "pop-it-admob").start();
    }

    private void loadAd() {
        if (!isActive() || !initialized || loading || cachedAd != null || checkingConsent
                || privacyFormOpen || showingRequest != null || !consent.canRequestAds()) return;
        loading = true;
        int generation = consentGeneration;
        RewardedAd.load(activity, adUnit, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override
            public void onAdLoaded(RewardedAd ad) {
                if (!isActive()) return;
                loading = false;
                if (generation != consentGeneration) {
                    loadAd();
                    return;
                }
                cachedAd = ad;
                loadedAt = SystemClock.elapsedRealtime();
                Log.i(TAG, "Refill rewarded ad loaded");
            }

            @Override
            public void onAdFailedToLoad(LoadAdError error) {
                if (!isActive()) return;
                loading = false;
                Log.i(TAG, "Refill ad could not load: " + error.getCode() + " (" + error.getDomain() + ")");
            }
        });
    }

    private void showRewarded(String request) {
        if (!isActive()) return;
        if (cachedAd != null && SystemClock.elapsedRealtime() - loadedAt >= MAX_AD_AGE_MS) cachedAd = null;
        if (cachedAd == null || checkingConsent || privacyFormOpen || showingRequest != null || !consent.canRequestAds()) {
            emit("admobRefill", request + ":unavailable");
            requestConsent();
            return;
        }
        RewardedAd ad = cachedAd;
        cachedAd = null;
        showingRequest = request;
        final boolean[] earned = {false};
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                finishPresentation(request, earned[0] ? "earned" : "closed");
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                Log.i(TAG, "Refill ad could not show: " + error.getCode());
                finishPresentation(request, "unavailable");
            }
        });
        ad.show(activity, reward -> earned[0] = true);
    }

    private void finishPresentation(String request, String result) {
        if (!isActive() || !request.equals(showingRequest)) return;
        showingRequest = null;
        emit("admobRefill", request + ":" + result);
        loadAd();
    }
}
