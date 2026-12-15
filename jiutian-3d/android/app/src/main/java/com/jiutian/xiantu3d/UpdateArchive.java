package com.jiutian.xiantu3d;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.URI;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashSet;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

// 只使用基础 Java 类。校验与解包可直接由桌面构建流水线复测。
final class UpdateArchive {
    static final long ZIP_LIMIT = 64L << 20;
    private static final long UNPACK_LIMIT = 128L << 20;
    private static final String VERSION = "[0-9]{1,8}\\.[0-9]{1,8}\\.[0-9]{1,8}";
    private static final String RELEASE = "https://github.com/tcbhls/jiutian-xiantu/releases/download/v";
    private UpdateArchive() {}

    static boolean validVersion(String value) {
        return value != null && value.matches(VERSION + "-ota\\.[0-9]{1,8}");
    }

    static boolean trustedArtifact(String url, boolean apk) {
        if (url == null || !url.startsWith(RELEASE)) return false;
        String path = url.substring(RELEASE.length());
        int slash = path.indexOf('/');
        if (slash <= 0) return false;
        String ver = path.substring(0, slash);
        if (!ver.matches(VERSION)) return false;
        String name = path.substring(slash + 1);
        if (apk) return name.equals("jiutian-3d-v" + ver + ".apk");
        // 同时兼容不可变带热更号文件名（防止 CDN 缓存与覆盖文件撞车导致 SHA-256 错配）及旧版命名
        return name.equals("jiutian-3d-ota-v" + ver + ".zip")
            || name.matches("jiutian-3d-ota-v" + ver.replace(".", "\\.") + "-ota\\.[0-9]{1,8}\\.zip");
    }

    static boolean trustedRedirect(URI url) {
        if (!"https".equals(url.getScheme()) || url.getUserInfo() != null ||
            url.getFragment() != null || (url.getPort() != -1 && url.getPort() != 443)) return false;
        String host = url.getHost();
        if ("github.com".equals(host))
            return url.toString().startsWith(RELEASE) && url.getPath().endsWith("/version.json") &&
                url.normalize().equals(url);
        return "release-assets.githubusercontent.com".equals(host) || "objects.githubusercontent.com".equals(host)
            || "github-releases.githubusercontent.com".equals(host);
    }

    static boolean complete(File root) {
        File page = new File(root, "index.html"), game = new File(root, "game.js");
        return page.isFile() && page.length() > 0 && game.isFile() && game.length() > 0;
    }

    static void verify(File input, String sha) throws IOException {
        if (input.length() < 1 || input.length() > ZIP_LIMIT || sha == null || !sha.matches("[a-fA-F0-9]{64}"))
            throw new IOException("版本清单或热更包无效");
        MessageDigest hash;
        try { hash = MessageDigest.getInstance("SHA-256"); }
        catch (NoSuchAlgorithmException e) { throw new IOException("设备不支持 SHA-256", e); }
        byte[] buf = new byte[32768];
        try (FileInputStream in = new FileInputStream(input)) {
            int n;
            while ((n = in.read(buf)) != -1) hash.update(buf, 0, n);
        }
        byte[] want = new byte[32];
        for (int i = 0; i < want.length; ++i) want[i] = (byte)Integer.parseInt(sha.substring(i*2, i*2+2), 16);
        if (!MessageDigest.isEqual(want, hash.digest())) throw new IOException("热更包 SHA-256 不匹配");
    }

    static void unpack(File input, File dir) throws IOException {
        if (!dir.mkdir()) throw new IOException("解包目录不可用");
        String root = dir.getCanonicalPath() + File.separator;
        byte[] buf = new byte[32768];
        long total = 0;
        HashSet<String> seen = new HashSet<>();
        try (ZipInputStream zip = new ZipInputStream(new FileInputStream(input))) {
            for (ZipEntry e; (e = zip.getNextEntry()) != null; zip.closeEntry()) {
                String name = e.getName();
                File file = new File(dir, name);
                String dest = file.getCanonicalPath();
                if (name.length() > 512 || name.startsWith("/") || name.indexOf('\\') >= 0 ||
                        name.indexOf(':') >= 0 || name.indexOf('\0') >= 0 || name.indexOf("//") >= 0 ||
                        name.matches("(^|.*/)\\.{1,2}(/.*|$)") || !dest.startsWith(root) ||
                        seen.size() >= 4096 || !seen.add(dest))
                    throw new IOException("热更包路径或条目数量无效");
                File parent = e.isDirectory() ? file : file.getParentFile();
                if (!parent.isDirectory() && !parent.mkdirs()) throw new IOException("无法创建资源目录");
                if (e.isDirectory()) {
                    if (zip.read() != -1) throw new IOException("无效目录条目");
                    continue;
                }
                if (!file.createNewFile()) throw new IOException("重复文件");
                try (FileOutputStream out = new FileOutputStream(file)) {
                    int n;
                    while ((n = zip.read(buf)) != -1) {
                        total += n;
                        if (total > UNPACK_LIMIT) throw new IOException("解压后超过 128 MiB");
                        out.write(buf, 0, n);
                    }
                }
            }
        }
        if (!complete(dir)) throw new IOException("缺少启动页或游戏脚本");
    }

    static void discard(File file) {
        File[] files = file.listFiles();
        if (files != null) for (File child : files) discard(child);
        file.delete();
    }
}
