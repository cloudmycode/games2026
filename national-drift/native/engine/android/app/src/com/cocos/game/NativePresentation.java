package com.cocos.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridge;
import org.json.JSONObject;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLConnection;
import java.util.ArrayList;

/** Approved HTML presentation over native Cocos gameplay, using bundled local assets only. */
public final class NativePresentation {
    private static final String ORIGIN = "https://national-drift.local/";
    private static Activity activity;
    private static WebView web;
    private static ImageView startup;
    private static boolean pageLoaded, homeVisible, resultsVisible, transitionVisible;
    private static final ArrayList<String> pending = new ArrayList<>();

    public static void attach(Activity owner) {
        activity = owner;
        startup = new ImageView(owner);
        startup.setBackgroundColor(Color.rgb(10, 17, 23));
        startup.setScaleType(ImageView.ScaleType.CENTER_CROP);
        try (InputStream image = owner.getAssets().open("native-ui/loading/missile-chase.png")) {
            startup.setImageBitmap(BitmapFactory.decodeStream(image));
        } catch (IOException error) { Log.e("DriftUI", "Loading artwork missing", error); }
        owner.addContentView(startup, new FrameLayout.LayoutParams(-1, -1));
    }

    public static void receive(String packet) {
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            try {
                String type = new JSONObject(packet).getString("type");
                ensureWebView();
                if (type.equals("home-open")) homeVisible = true;
                else if (type.equals("home-hide")) homeVisible = false;
                else if (type.equals("result-state")) resultsVisible = true;
                else if (type.equals("result-hide")) resultsVisible = false;
                else if (type.equals("transition")) transitionVisible = true;
                refreshVisibility();
                if (pageLoaded) deliver(packet);
                else pending.add(packet);
                if (startup != null) startup.bringToFront();
            } catch (Exception error) { Log.e("DriftUI", "Presentation message failed", error); }
        });
    }

    private static void refreshVisibility() {
        if (web != null) web.setVisibility(homeVisible || resultsVisible || transitionVisible ? View.VISIBLE : View.GONE);
    }

    private static void ensureWebView() {
        if (web != null) return;
        web = new WebView(activity);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setVisibility(View.GONE);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new NativeMessages(), "NativeDrift");
        if ((activity.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                Log.d("DriftUI", message.message() + " @ " + message.sourceId() + ":" + message.lineNumber());
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return !request.getUrl().toString().startsWith(ORIGIN); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (!url.startsWith(ORIGIN)) return new WebResourceResponse("text/plain", "UTF-8", null);
                String asset = request.getUrl().getPath();
                if (asset == null || asset.contains("..")) return new WebResourceResponse("text/plain", "UTF-8", null);
                try {
                    String mime = URLConnection.guessContentTypeFromName(asset);
                    if (asset.endsWith(".js")) mime = "application/javascript";
                    else if (asset.endsWith(".css")) mime = "text/css";
                    else if (asset.endsWith(".webp")) mime = "image/webp";
                    else if (asset.endsWith(".ttf")) mime = "font/ttf";
                    else if (asset.endsWith(".woff2")) mime = "font/woff2";
                    else if (asset.endsWith(".json")) mime = "application/json";
                    return new WebResourceResponse(mime == null ? "application/octet-stream" : mime, "UTF-8", activity.getAssets().open("native-ui" + asset));
                } catch (IOException error) { Log.e("DriftUI", "Missing UI asset " + asset, error); return new WebResourceResponse("text/plain", "UTF-8", null); }
            }
            @Override public void onPageFinished(WebView view, String url) {
                pageLoaded = true;
                for (String packet : pending) deliver(packet);
                pending.clear();
            }
        });
        activity.addContentView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(ORIGIN + "index.html");
    }

    private static void deliver(String packet) {
        // Bound each evaluation, including model packs larger than a WebView IPC message.
        web.evaluateJavascript("window.__driftPacket=[]", null);
        for (int offset = 0; offset < packet.length(); offset += 64 * 1024) {
            String part = packet.substring(offset, Math.min(packet.length(), offset + 64 * 1024));
            web.evaluateJavascript("window.__driftPacket.push(" + JSONObject.quote(part) + ")", null);
        }
        web.evaluateJavascript("window.NativeDriftUI.receive(JSON.parse(window.__driftPacket.join('')));window.__driftPacket=null;", null);
    }

    public static void gameReady() {
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            if (pageLoaded) deliver("{\"type\":\"game-ready\"}");
            if (startup != null) {
                final ImageView image = startup;
                startup = null;
                image.animate().alpha(0).setDuration(250).withEndAction(() -> ((ViewGroup) image.getParent()).removeView(image)).start();
            }
            Log.i("DriftUI", "Current game and approved Android UI ready");
        });
    }

    public static boolean handleBack() {
        if (web == null || !(homeVisible || resultsVisible)) return false;
        web.evaluateJavascript("window.NativeDriftUI.back()", null);
        return true;
    }
    public static boolean isVisible() { return homeVisible || resultsVisible || transitionVisible; }
    public static void pause() { if (web != null) web.onPause(); }
    public static void resume() { if (web != null) web.onResume(); }
    public static void destroy() {
        if (web != null) { ((ViewGroup) web.getParent()).removeView(web); web.removeJavascriptInterface("NativeDrift"); web.destroy(); }
        web = null; startup = null; activity = null; pageLoaded = homeVisible = resultsVisible = transitionVisible = false; pending.clear();
    }

    private static void showPrivacyPolicy(Activity owner) {
        if (owner.isFinishing() || owner.isDestroyed()) return;
        WebView policy = new WebView(owner);
        policy.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        policy.loadUrl("file:///android_asset/native-ui/privacy.html");
        AlertDialog dialog = new AlertDialog.Builder(owner).setView(policy)
                .setPositiveButton(android.R.string.ok, null).create();
        dialog.setOnDismissListener(ignored -> policy.destroy());
        dialog.show();
    }

    public static final class NativeMessages {
        @JavascriptInterface public void postMessage(String message) {
            try {
                JSONObject packet = new JSONObject(message);
                if (packet.optString("type").equals("privacy-policy")) {
                    Activity owner = activity;
                    if (owner != null) owner.runOnUiThread(() -> showPrivacyPolicy(owner));
                    return;
                }
                if (packet.optString("type").equals("presentation-visibility")) {
                    if (activity != null) activity.runOnUiThread(() -> { transitionVisible = packet.optBoolean("transition"); refreshVisibility(); });
                    return;
                }
            } catch (Exception error) { Log.e("DriftUI", "Invalid UI command", error); return; }
            CocosHelper.runOnGameThread(() -> JsbBridge.sendToScript("national-drift:ui", message));
        }
    }
}
