package com.jiutian.xiantu3d;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.webkit.WebView;

import org.json.JSONObject;
import org.json.JSONArray;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

// 主线程只管理启动入口与系统安装窗口，下载、摘要、解包及安装包校验走工作线程。
final class NativeUpdates {
    static final int INSTALL_SETTINGS = 91;
    private static final String[] SOURCES = {
        "https://github.com/tcbhls/jiutian-xiantu/releases/latest/download/version.json",
        "https://raw.githubusercontent.com/tcbhls/jiutian-xiantu/main/jiutian-3d/version.json",
        "https://cdn.jsdelivr.net/gh/tcbhls/jiutian-xiantu@main/jiutian-3d/version.json"
    };
    private final Activity activity;
    private final WebView web;
    private final SharedPreferences state;
    private final PackageInfo self;
    private final File root;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile boolean closed;
    private String loaded = "";
    private long deadline;
    private boolean acknowledged;
    private final ExecutorService mirrors = Executors.newFixedThreadPool(SOURCES.length);
    private volatile List<JSONObject> manifests = Collections.emptyList();
    private volatile int queryId;
    private volatile long requestedCode;
    private final Runnable timeout = this::bootExpired;

    NativeUpdates(Activity host, WebView view) {
        activity = host;
        web = view;
        state = host.getSharedPreferences("jiutian.updates", Activity.MODE_PRIVATE);
        root = new File(host.getFilesDir(), "ota");
        try { self = host.getPackageManager().getPackageInfo(host.getPackageName(), signatureFlag()); }
        catch (PackageManager.NameNotFoundException e) { throw new IllegalStateException(e); }
    }

    @SuppressWarnings("deprecation")
    private static long version(PackageInfo p) {
        return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
    }

    // 先落盘未确认标识，再启动页面。上次被系统终止、壳升级或入口损坏时直接回到内置资源。
    synchronized String startUrl(String builtin) {
        String key = state.getString("active", "");
        if (key.isEmpty()) return builtin;
        File dir = new File(root, key);
        if (!UpdateArchive.validVersion(key) || state.getLong("native", -1) != version(self) ||
                state.getBoolean("launching", false) || !UpdateArchive.complete(dir) ||
                !state.edit().putBoolean("launching", true).commit()) {
            rollback(key);
            return builtin;
        }
        loaded = key;
        deadline = SystemClock.elapsedRealtime() + 5000;
        web.postDelayed(timeout, 5000);
        return Uri.fromFile(new File(dir, "index.html")).toString();
    }

    private boolean rollback(String bad) {
        return state.edit().remove("active").remove("native").remove("launching").putString("skip",bad).commit();
    }

    private synchronized void bootExpired() {
        if (closed || deadline == 0) return;
        deadline = 0;
        rollback(loaded);
        activity.recreate();
    }

    synchronized void markBootOk() {
        if (closed || acknowledged) return;
        if (!loaded.isEmpty()) {
            if (deadline == 0 || SystemClock.elapsedRealtime() > deadline) return;
            if (!state.edit().remove("launching").commit()) return;
            deadline = 0;
            web.removeCallbacks(timeout);
        }
        acknowledged = true;
        // 包括内置页回滚后的首帧。清理与下载同队列，保留正在运行和已激活待重启的两份资源。
        worker.execute(() -> {
            if (closed) return;
            String pending=state.getString("active","");
            new File(activity.getCacheDir(),"ota.zip").delete();
            File[] dirs = root.listFiles();
            if (dirs == null) return;
            for (File d : dirs) {
                String name=d.getName();
                if (!closed && !loaded.equals(name) && !pending.equals(name)
                        && (UpdateArchive.validVersion(name) || ".incoming".equals(name)))
                    UpdateArchive.discard(d);
            }
        });
    }

    synchronized String info() {
        try {
            return new JSONObject().put("versionName",self.versionName).put("versionCode",version(self))
                .put("activeOta",loaded).put("pendingOta",state.getString("active",""))
                .put("skip",state.getString("skip","")).put("isAndroid",true).toString();
        } catch (Exception e) { return "{}"; }
    }
    synchronized boolean reset() {
        return !closed && deadline == 0 && !busy.get() && rollback(state.getString("active",""));
    }
    synchronized void close() {
        closed = true;
        web.removeCallbacks(timeout);
        worker.shutdownNow();
        mirrors.shutdownNow();
    }
    private void js(String call) {
        activity.runOnUiThread(() -> { if (!closed) web.evaluateJavascript(call, null); });
    }
    private void progress(int pct, String stage) {
        js("window.__jtOtaProgress&&window.__jtOtaProgress(" + pct + "," + JSONObject.quote(stage) + ")");
    }
    private void error(String msg) { progress(-1, msg); }

    // 仅跟随本仓库的发布重定向和 GitHub 资源主机，禁止明文降级及任意 URL 下载。
    private void copy(String from, OutputStream sink, long limit, long end, boolean notify) throws Exception {
        URI uri = new URI(from);
        byte[] buf = new byte[32768];
        for (int hop=0; hop<6; hop++) {
            int timeout = (int)Math.min(25000, end-SystemClock.elapsedRealtime());
            if (timeout <= 0 || closed) throw new IOException("请求超时");
            HttpURLConnection c = (HttpURLConnection)uri.toURL().openConnection();
            try {
                c.setConnectTimeout(timeout);
                c.setReadTimeout(timeout);
                c.setUseCaches(false);
                c.setInstanceFollowRedirects(false);
                c.setRequestProperty("Accept-Encoding","identity");
                c.setRequestProperty("User-Agent","Jiutian-Xiantu/Android");
                int status = c.getResponseCode();
                if (status>=300 && status<400 && c.getHeaderField("Location") != null) {
                    uri = uri.resolve(c.getHeaderField("Location"));
                    if (!UpdateArchive.trustedRedirect(uri)) throw new IOException("未知下载地址");
                    continue;
                }
                if (status!=200) throw new IOException("资源不可用");
                long expected = c.getContentLengthLong();
                if (expected>limit || expected==0) throw new IOException("文件大小异常");
                int prev=0;
                long actual=0;
                try (InputStream in=c.getInputStream()) {
                    int n;
                    while ((n=in.read(buf))!=-1) {
                        if (closed || SystemClock.elapsedRealtime()>end) throw new IOException("下载超时");
                        actual+=n;
                        if (actual>limit) throw new IOException("文件过大");
                        sink.write(buf,0,n);
                        int pct=expected>0 ? (int)(actual*94/expected) : 0;
                        if (notify && pct>prev) { progress(pct,"download"); prev=pct; }
                    }
                }
                if (actual==0 || (expected>0 && expected!=actual)) throw new IOException("下载不完整");
                return;
            } finally { c.disconnect(); }
        }
        throw new IOException("重定向次数过多");
    }

    void query(int id) {
        if (closed || busy.get()) return;
        manifests = Collections.emptyList();
        queryId = id;
        worker.execute(() -> {
            long end = SystemClock.elapsedRealtime() + 7000;
            List<Callable<JSONObject>> requests = new ArrayList<>();
            for (String source : SOURCES) requests.add(() -> {
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                copy(source, bytes, 65536, end, false);
                JSONObject o = new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8));
                if (!UpdateArchive.validVersion(o.optString("otaVersion")) ||
                        !o.optString("otaVersion").startsWith(o.optString("versionName")+"-ota.") ||
                        !o.optString("otaSha256").matches("[0-9a-fA-F]{64}") ||
                        !UpdateArchive.trustedArtifact(o.optString("otaZipUrl"), false) ||
                        !UpdateArchive.trustedArtifact(o.optString("apkUrl"), true)) return null;
                return o;
            });
            List<JSONObject> valid = new ArrayList<>();
            try {
                for (Future<JSONObject> reply : mirrors.invokeAll(requests,7000,TimeUnit.MILLISECONDS)) {
                    if (reply.isCancelled()) continue;
                    try {
                        JSONObject value = reply.get();
                        if (value != null) valid.add(value);
                    } catch (Exception ignored) {}
                }
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
            if (closed || queryId!=id) return;
            manifests = valid;
            JSONArray result = new JSONArray();
            for (JSONObject item : valid) result.put(item);
            js("window.__jtVersionManifest&&window.__jtVersionManifest("+id+","+JSONObject.quote(result.toString())+")");
        });
    }

    private void download(String url, File file, long limit) throws Exception {
        Exception last = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            progress(0, "download");
            try (FileOutputStream out = new FileOutputStream(file)) {
                copy(url, out, limit, SystemClock.elapsedRealtime() + 240000, true);
                out.getFD().sync();
                progress(95, "verify");
                return;
            } catch (Exception e) {
                last = e;
                file.delete();
                if (closed || attempt == 1) throw e;
            }
        }
        if (last != null) throw last;
    }

    private static String reason(Exception e, String fallback) {
        String msg = e == null ? null : e.getMessage();
        if (msg == null || msg.trim().isEmpty()) return fallback;
        msg = msg.replaceAll("[\\r\\n]+", " ").trim();
        return msg.length() > 64 ? msg.substring(0, 64) : msg;
    }

    boolean apply(String url, String digest, String key) {
        JSONObject m=null;
        for (JSONObject candidate : manifests) {
            if (candidate.optString("otaVersion").equals(key) && candidate.optString("otaZipUrl").equals(url) &&
                    candidate.optString("otaSha256").equalsIgnoreCase(digest) &&
                    candidate.optInt("minNativeCode",Integer.MAX_VALUE)<=version(self)) { m=candidate; break; }
        }
        if (closed || !UpdateArchive.validVersion(key) || !UpdateArchive.trustedArtifact(url,false) ||
                m==null || key.equals(loaded) ||
                !busy.compareAndSet(false,true)) return false;
        worker.execute(() -> {
            File zip=new File(activity.getCacheDir(),"ota.zip");
            File temp=new File(root,".incoming");
            try {
                download(url,zip,UpdateArchive.ZIP_LIMIT);
                UpdateArchive.verify(zip,digest);
                progress(97,"extract");
                if (!root.isDirectory() && !root.mkdirs()) throw new IOException();
                UpdateArchive.discard(temp);
                UpdateArchive.unpack(zip,temp);
                activate(temp,key);
                progress(100,"ready");
            } catch (Exception e) {
                error("热更未完成：" + reason(e, "下载或校验失败，当前版本未切换"));
            } finally {
                zip.delete();
                UpdateArchive.discard(temp);
                busy.set(false);
            }
        });
        return true;
    }

    private synchronized void activate(File stage, String key) throws IOException {
        if (closed || deadline!=0 || key.equals(loaded)) throw new IOException();
        File dest=new File(root,key);
        if (dest.exists()) {
            if (key.equals(state.getString("active",""))) throw new IOException();
            UpdateArchive.discard(dest);
        }
        if (!stage.renameTo(dest)) throw new IOException();
        if (!state.edit().putString("active",key).putLong("native",version(self))
                .remove("launching").remove("skip").commit()) throw new IOException();
    }

    @SuppressWarnings("deprecation")
    private static int signatureFlag() {
        return Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }

    @SuppressWarnings("deprecation")
    private static HashSet<Signature> signers(PackageInfo pack) {
        if (pack == null) return new HashSet<>();
        Signature[] signatures = null;
        if (Build.VERSION.SDK_INT >= 28 && pack.signingInfo != null) {
            signatures = pack.signingInfo.hasMultipleSigners()
                ? pack.signingInfo.getApkContentsSigners()
                : pack.signingInfo.getSigningCertificateHistory();
            if (signatures == null) signatures = pack.signingInfo.getApkContentsSigners();
        }
        if (signatures == null) signatures = pack.signatures;
        return signatures == null ? new HashSet<>() : new HashSet<>(Arrays.asList(signatures));
    }

    boolean install(String url) {
        long wanted=0;
        for (JSONObject m : manifests) if (m.optString("apkUrl").equals(url) && m.optLong("minNativeCode")>version(self))
            wanted = Math.max(wanted,m.optLong("versionCode"));
        if (closed || !UpdateArchive.trustedArtifact(url,true) || wanted<=version(self) ||
                !busy.compareAndSet(false,true)) return false;
        requestedCode=wanted;
        worker.execute(() -> {
            try {
                File apk=UpdateFileProvider.apk(activity);
                download(url,apk,192L << 20);
                verifyAndPrompt(apk,requestedCode);
            } catch (Exception e) {
                busy.set(false);
                error("安装包更新未完成：" + reason(e, "下载失败或签名不匹配"));
            }
        });
        return true;
    }

    @SuppressWarnings("deprecation")
    private void verifyAndPrompt(File file, long wanted) throws Exception {
        PackageInfo apk=activity.getPackageManager().getPackageArchiveInfo(file.getPath(),signatureFlag());
        // 兼容部分 Android 14/HyperOS 机型 getPackageArchiveInfo 偶发未填充 signingInfo 的情况
        if (apk!=null && signers(apk).isEmpty() && Build.VERSION.SDK_INT>=28) {
            PackageInfo legacy=activity.getPackageManager().getPackageArchiveInfo(file.getPath(),PackageManager.GET_SIGNATURES);
            if (legacy!=null) apk=legacy;
        }
        HashSet<Signature> selfSigs=signers(self), apkSigs=signers(apk);
        if (apk==null || !self.packageName.equals(apk.packageName) || version(apk)!=wanted ||
                version(apk)<=version(self) || selfSigs.isEmpty() || !apkSigs.equals(selfSigs)) {
            file.delete();
            throw new IOException("安装包版本、包名或签名与本机不匹配");
        }
        activity.runOnUiThread(() -> {
            if (closed) return;
            try {
                if (Build.VERSION.SDK_INT>=26 && !activity.getPackageManager().canRequestPackageInstalls()) {
                    progress(98,"permission");
                    activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:"+self.packageName)),INSTALL_SETTINGS);
                    return;
                }
                Uri target=UpdateFileProvider.uri(activity);
                Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(target,UpdateFileProvider.MIME)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                intent.setClipData(ClipData.newRawUri("九天仙途",target));
                activity.startActivity(intent);
                progress(100,"install");
            } catch (Exception e) { error("无法启动系统安装器：" + reason(e, "请检查安装权限")); }
            busy.set(false);
        });
    }

    void permissionResult() {
        if (closed || !busy.get()) return;
        if (Build.VERSION.SDK_INT>=26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            busy.set(false);
            error("未允许从此来源安装，已取消本次更新");
            return;
        }
        worker.execute(() -> {
            try { verifyAndPrompt(UpdateFileProvider.apk(activity),requestedCode); }
            catch (Exception e) { busy.set(false); error("请重新下载安装包"); }
        });
    }
}
