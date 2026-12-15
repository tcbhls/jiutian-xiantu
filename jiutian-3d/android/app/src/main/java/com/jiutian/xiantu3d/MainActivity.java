package com.jiutian.xiantu3d;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * 九天仙途 安卓壳：全屏横屏 WebView，加载打包在 assets 里的单文件游戏。
 * 存档在 WebView 的 localStorage 里（应用私有目录），覆盖安装（同一签名）不会丢。
 * 启动健康检查与更新界面由 src/updater.js 驱动。
 */
public class MainActivity extends Activity {
    private static final int REQ_PICK = 1;
    private static final int REQ_SAVE = 2;
    private static final String HOME = "file:///android_asset/index.html";

    private WebView web;
    private NativeUpdates updates;
    private String entry;
    private ValueCallback<Uri[]> fileCallback;
    private String pendingSaveText;
    private long lastBackAt;

    @SuppressWarnings("deprecation")
    private void applyImmersive() {
        Window win = getWindow();
        if (win == null) return;
        win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = win.getAttributes();
            if (lp.layoutInDisplayCutoutMode != WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES) {
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                win.setAttributes(lp);
            }
        }
        View decor = win.getDecorView();
        if (decor != null) {
            decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            );
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        applyImmersive();

        web = new WebView(this);
        web.setBackgroundColor(0xFF14120F);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage：存档就在这里
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true); // 允许 file:///android_asset/ 页面读取同包内子目录资源与纹理（同时保留 file:// 存档源）
        s.setTextZoom(100);                    // 不跟随系统字号，避免排版被撑乱；游戏内自带字号设置
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);

        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowContentAccess(false);
        updates = new NativeUpdates(this, web);
        entry = updates.startUrl(HOME);
        web.addJavascriptInterface(new Bridge(), "JTNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (entry.equals(url)) return false;
                // 原生桥只给本地游戏页，网页外链交由浏览器处理。
                if (url != null && url.startsWith("https://")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "选择存档文件"), REQ_PICK);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        // 不恢复旧 WebView 的历史页面，以免重启时绕开健康检查或回滚。
        web.loadUrl(entry);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersive();
    }

    /** 返回键：先问页面要不要自己处理（关浮层 / 回上一页），页面不处理时两秒内再按一次才退出。 */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(function(){try{return !!(window.JT_BACK&&JT_BACK())}catch(e){return false}})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String v) {
                    if ("true".equals(v)) return;
                    long now = System.currentTimeMillis();
                    if (now - lastBackAt < 2000) { finish(); return; }
                    lastBackAt = now;
                    Toast.makeText(MainActivity.this, "再按一次退出（进度已自动保存）", Toast.LENGTH_SHORT).show();
                }
            });
    }

    @Override
    protected void onPause() {
        // 切后台前强制落盘一次
        web.evaluateJavascript("(function(){try{var g=window.__jt&&window.__jt.G;if(g&&g.isPlay()&&!g.busy())g.save()}catch(e){}})()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyImmersive();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (updates != null) updates.close();
        if (web != null) {
            web.removeJavascriptInterface("JTNative");
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == NativeUpdates.INSTALL_SETTINGS) { updates.permissionResult(); return; }
        if (req == REQ_PICK) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
                fileCallback = null;
            }
        } else if (req == REQ_SAVE) {
            String text = pendingSaveText;
            pendingSaveText = null;
            if (res != RESULT_OK || data == null || data.getData() == null || text == null) return;
            try (OutputStream os = getContentResolver().openOutputStream(data.getData())) {
                if (os == null) throw new IllegalStateException("无法写入");
                os.write(text.getBytes(StandardCharsets.UTF_8));
                Toast.makeText(this, "存档已导出", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "导出失败：" + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        }
    }

    /** 页面可调用的原生能力：window.JTNative.xxx(...) */
    private class Bridge {
        @JavascriptInterface public String getNativeInfo() { return updates.info(); }
        @JavascriptInterface public void checkVersion(int id) { updates.query(id); }
        @JavascriptInterface public boolean applyOta(String zipUrl,String sha256,String otaVersion) {
            return updates.apply(zipUrl,sha256,otaVersion);
        }
        @JavascriptInterface public void markBootOk() { updates.markBootOk(); }
        @JavascriptInterface public boolean resetOta() { return updates.reset(); }
        @JavascriptInterface public boolean downloadAndInstallApk(String apkUrl) { return updates.install(apkUrl); }
        @JavascriptInterface public void restart() { runOnUiThread(() -> recreate()); }

        @JavascriptInterface
        public void setOrientation(final String mode) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    int ori = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
                    if ("portrait".equals(mode)) ori = ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT;
                    else if ("auto".equals(mode)) ori = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
                    setRequestedOrientation(ori);
                    applyImmersive();
                }
            });
        }

        // 按入口路径隔离存储的系统，在跨来源时逐卷合并；写入前额外保留最近一次冲突的两方原件。
        @JavascriptInterface public boolean keepSlots(String slots) {
            if (slots == null || slots.length() > 8388608) return false;
            return getSharedPreferences("slotTransfer", MODE_PRIVATE)
                .edit().putString("slots",slots).putString("source",entry).commit();
        }
        @JavascriptInterface public boolean backupSlots(String raw) {
            return raw!=null && raw.length()<=16777216 && getSharedPreferences("slotRecovery", MODE_PRIVATE)
                .edit().putString("conflict",raw).commit();
        }
        @JavascriptInterface public String recoverySlots() {
            return getSharedPreferences("slotRecovery", MODE_PRIVATE).getString("conflict","");
        }
        @JavascriptInterface public String previousSlots() {
            android.content.SharedPreferences saved = getSharedPreferences("slotTransfer", MODE_PRIVATE);
            return entry.equals(saved.getString("source","")) ? "" : saved.getString("slots","");
        }

        @JavascriptInterface
        public void copy(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("九天仙途", text));
                }
            });
        }

        @JavascriptInterface
        public void saveFile(final String name, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingSaveText = text;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("application/json");
                    i.putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(i, REQ_SAVE);
                    } catch (Exception e) {
                        pendingSaveText = null;
                        Toast.makeText(MainActivity.this, "系统不支持文件导出，请改用复制存档码", Toast.LENGTH_LONG).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public void toast(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() { Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show(); }
            });
        }
    }
}
