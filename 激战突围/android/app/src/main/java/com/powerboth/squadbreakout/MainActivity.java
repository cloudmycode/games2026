package com.powerboth.squadbreakout;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String GAME_URL = ORIGIN + "/game/index.html";
    private static final String POLICY_URL = ORIGIN + "/policy/privacy.html";
    private static final String PLAY_URL = "https://play.powerboth.com/jizhantuwei/";
    private static final int SHARE_REQUEST = 1;

    private WebView game;
    private AdMobAds ads;
    private AlertDialog privacyDialog;
    private boolean sharing;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(9, 22, 38));
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            }
            return insets;
        });

        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(9, 22, 38));
        root.addView(game, new LinearLayout.LayoutParams(-1, 0, 1));
        FrameLayout banner = new FrameLayout(this);
        banner.setVisibility(View.GONE);
        banner.setPadding(0, Math.round(8 * getResources().getDisplayMetrics().density), 0, 0);
        root.addView(banner, new LinearLayout.LayoutParams(-1, -2));
        setContentView(root);
        ads = new AdMobAds(this, banner);
        configureGame();
        game.loadUrl(GAME_URL);
    }

    private void configureGame() {
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/game/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        game.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !GAME_URL.equals(request.getUrl().toString());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse response = loader.shouldInterceptRequest(request.getUrl());
                if (response != null) return response;
                return new WebResourceResponse("text/plain", "UTF-8", 404,
                        "Not Found", Collections.emptyMap(), null);
            }
        });

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(game, "SquadBreakoutAndroid", Collections.singleton(ORIGIN),
                    (view, message, source, isMainFrame, reply) -> {
                        if (isMainFrame && ORIGIN.equals(source.toString()) && GAME_URL.equals(view.getUrl())) {
                            onGameMessage(message.getData(), reply);
                        }
                    });
        }
    }

    private void onGameMessage(String data, JavaScriptReplyProxy reply) {
        if (data == null) return;
        try {
            JSONObject request = new JSONObject(data);
            if ("banner".equals(request.getString("action"))) {
                ads.setBannerWanted(request.getBoolean("value"));
                return;
            }
            int id = request.getInt("id");
            AdMobAds.Result complete = result -> sendResult(reply, id, result);
            switch (request.getString("action")) {
                case "levelBreak": ads.levelBreak(complete); break;
                case "rewarded":
                    ads.confirmRewarded(request.getString("offer"), request.getString("watch"),
                            request.getString("decline"), complete);
                    break;
                case "share": complete.accept(openShareSheet()); break;
                case "privacyPolicy": complete.accept(showPrivacyPolicy(request.getString("close"))); break;
                case "privacyStatus": complete.accept(ads.privacyOptionsRequired() ? "required" : "optional"); break;
                case "privacyOptions": ads.showPrivacyOptions(complete); break;
                default: complete.accept("unavailable"); break;
            }
        } catch (JSONException error) {
            Log.w("SquadBreakout", "Invalid game bridge message", error);
        }
    }

    private String showPrivacyPolicy(String closeLabel) {
        if (privacyDialog != null || !hasWindowFocus() || ads.isPresenting()) return "busy";
        WebView policy = new WebView(this);
        WebSettings settings = policy.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/policy/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        policy.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (POLICY_URL.equals(request.getUrl().toString())) {
                    return loader.shouldInterceptRequest(request.getUrl());
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404,
                        "Not Found", Collections.emptyMap(), null);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (POLICY_URL.equals(url.toString())) return false;
                if (request.isForMainFrame() && request.hasGesture()) {
                    try {
                        if ("https".equals(url.getScheme())) {
                            startActivity(new Intent(Intent.ACTION_VIEW, url));
                        } else if ("mailto".equals(url.getScheme())) {
                            startActivity(new Intent(Intent.ACTION_SENDTO, url));
                        }
                    } catch (ActivityNotFoundException ignored) {
                        // The policy and contact address remain readable in the dialog.
                    }
                }
                return true;
            }
        });
        FrameLayout content = new FrameLayout(this);
        int policyHeight = Math.round(game.getHeight() * 0.76f);
        content.addView(policy, new FrameLayout.LayoutParams(-1, policyHeight));
        privacyDialog = new AlertDialog.Builder(this)
                .setView(content)
                .setPositiveButton(closeLabel, null)
                .create();
        privacyDialog.setOnDismissListener(dialog -> {
            ((ViewGroup) policy.getParent()).removeView(policy);
            policy.destroy();
            privacyDialog = null;
        });
        privacyDialog.show();
        policy.loadUrl(POLICY_URL);
        return "opened";
    }

    private void sendResult(JavaScriptReplyProxy reply, int id, String result) {
        if (isDestroyed()) return;
        try {
            reply.postMessage(new JSONObject().put("id", id).put("result", result).toString());
        } catch (JSONException | IllegalStateException error) {
            Log.w("SquadBreakout", "Game page is no longer available", error);
        }
    }

    private String openShareSheet() {
        if (sharing || !hasWindowFocus() || ads.isPresenting()) return "busy";
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_TITLE, "Squad Breakout");
        send.putExtra(Intent.EXTRA_TEXT, "Squad Breakout\n" + PLAY_URL);
        try {
            sharing = true;
            startActivityForResult(Intent.createChooser(send, null), SHARE_REQUEST);
            return "opened";
        } catch (ActivityNotFoundException error) {
            sharing = false;
            return "unavailable";
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent result) {
        super.onActivityResult(requestCode, resultCode, result);
        if (requestCode == SHARE_REQUEST) sharing = false;
    }

    @Override
    protected void onResume() {
        super.onResume();
        game.onResume();
        ads.resume();
    }

    @Override
    protected void onPause() {
        ads.pause();
        game.onPause();
        super.onPause();
    }

    @Override
    public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        ads.refreshBanner();
    }

    @Override
    protected void onDestroy() {
        if (privacyDialog != null) privacyDialog.dismiss();
        ads.destroy();
        ((LinearLayout) game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
