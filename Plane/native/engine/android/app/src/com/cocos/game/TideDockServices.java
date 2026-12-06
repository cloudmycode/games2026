package com.cocos.game;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;

import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridgeWrapper;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

public final class TideDockServices {
    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final TideDockRewardedAds rewardedAds;
    private volatile boolean closed;

    public TideDockServices(Activity activity) {
        this.activity = activity;
        rewardedAds = new TideDockRewardedAds(activity, main, this::reply);
        JsbBridgeWrapper bridge = JsbBridgeWrapper.getInstance();
        bridge.addScriptEventListener("TideDock.review", id -> main.post(() -> requestReview(id)));
        bridge.addScriptEventListener("TideDock.reward", id -> main.post(() -> rewardedAds.requestReward(id)));
        bridge.addScriptEventListener("TideDock.adPrivacyStatus", id -> main.post(() -> rewardedAds.privacyStatus(id)));
        bridge.addScriptEventListener("TideDock.adPrivacy", id -> main.post(() -> rewardedAds.openPrivacyOptions(id)));
    }

    public void onResume() { rewardedAds.onResume(); }
    public void onPause() { rewardedAds.onPause(); }

    private void reply(String id, String status) {
        if (closed) return;
        CocosHelper.runOnGameThread(() -> {
            if (!closed) JsbBridgeWrapper.getInstance().dispatchEventToScript("TideDock.result." + id, status);
        });
    }

    private void requestReview(String id) {
        if (closed || activity.isFinishing()) return;
        ReviewManager manager = ReviewManagerFactory.create(activity);
        manager.requestReviewFlow().addOnCompleteListener(request -> {
            if (!request.isSuccessful() || closed || activity.isFinishing()) {
                reply(id, "unavailable");
                return;
            }
            manager.launchReviewFlow(activity, request.getResult()).addOnCompleteListener(flow -> reply(id, "done"));
        });
    }

    public void close() {
        closed = true;
        rewardedAds.close();
        main.removeCallbacksAndMessages(null);
        JsbBridgeWrapper bridge = JsbBridgeWrapper.getInstance();
        bridge.removeAllListenersForEvent("TideDock.review");
        bridge.removeAllListenersForEvent("TideDock.reward");
        bridge.removeAllListenersForEvent("TideDock.adPrivacyStatus");
        bridge.removeAllListenersForEvent("TideDock.adPrivacy");
    }
}
